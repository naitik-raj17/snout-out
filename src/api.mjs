import { randomUUID } from 'node:crypto';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SNSClient, SubscribeCommand, UnsubscribeCommand } from '@aws-sdk/client-sns';
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { PhotoError, publishPhoto, s3 } from './photos.mjs';
import { claimExpired, createOrMergeSpot, ddb, isGone, scanAll } from './spots.mjs';

const sns = new SNSClient({});
const Bucket = process.env.PHOTO_BUCKET;
const NOT_YOURS = 'Only the volunteer who claimed this spot can close it.';
const PHOTO_KEY = /^photos\/[0-9a-f-]{36}\.jpg$/;

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const view = key => key && getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: 3600 });
const within = (n, max) => typeof n === 'number' && Math.abs(n) <= max;

// What anyone may see. Never includes who claimed a spot (claimedBy is a Cognito user id).
const publicSpot = async s => ({ spotId: s.spotId, lat: s.lat, lon: s.lon, status: claimExpired(s) ? 'OPEN' : s.status, urgent: s.urgent,
  animals: s.animals, note: s.note, reports: s.reports, reportedAt: s.reportedAt, lastSeenAt: s.lastSeenAt,
  claimExpiresAt: s.claimExpiresAt, doneAt: s.doneAt,
  photoUrl: await view(s.photos.at(-1)), afterUrl: await view(s.afterPhoto) });

// Conditional write: two people can never claim or close the same spot
async function updateSpot(spotId, params, conflict) {
  try {
    const { Attributes } = await ddb.send(new UpdateCommand({ TableName: process.env.SPOTS_TABLE, Key: { spotId },
      ReturnValues: 'ALL_NEW', ExpressionAttributeNames: { '#s': 'status' }, ...params }));
    return json(200, await publicSpot(Attributes));
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') return json(409, { error: conflict });
    throw err;
  }
}

export const handler = async (e) => {
  try { return await route(e); }
  catch (err) {
    if (err instanceof PhotoError) return json(400, { error: err.message });
    console.error(e.routeKey, err);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
};

async function route(e) {
  let body;
  try {
    const raw = e.isBase64Encoded ? Buffer.from(e.body, 'base64').toString() : e.body;
    body = JSON.parse(raw || '{}') ?? {};
  } catch { return json(400, { error: 'bad json' }); }

  // Set only on routes where API Gateway has already checked the login
  const claims = e.requestContext?.authorizer?.jwt?.claims, me = claims?.sub;
  const now = Date.now();

  switch (e.routeKey) {
    case 'POST /upload-url': {
      const key = `photos/${randomUUID()}.jpg`;
      const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: key, ContentType: 'image/jpeg' }), { expiresIn: 300 });
      return json(200, { key, url });
    }
    case 'POST /reports': {
      const { photoKey, lat, lon, note, young } = body;
      if (!PHOTO_KEY.test(photoKey) || !within(lat, 90) || !within(lon, 180))
        return json(400, { error: 'photo and location are needed' });
      const ai = await publishPhoto(photoKey, { needAnimal: true });
      if (!ai.animal) return json(422, { error: "We couldn't see a dog or cat in this photo." });
      const spot = await createOrMergeSpot({ lat, lon, photoKey: ai.key, note: String(note ?? '').slice(0, 200),
        animals: ai.animals, urgent: ai.urgent || young === true }); // the person there can see puppies the AI missed
      return json(201, { ...await publicSpot(spot), merged: Boolean(spot.merged), facesHidden: ai.facesHidden });
    }
    case 'GET /spots': { // everything still needing help, plus spots closed in the last 24 hours
      const since = now - 24 * 3600e3;
      const recent = (await scanAll(process.env.SPOTS_TABLE)).filter(s => (s.status === 'DONE' ? s.doneAt > since : !isGone(s)));
      return json(200, await Promise.all(recent.map(publicSpot)));
    }
    case 'POST /spots/{id}/seen': { // a passer-by says "still here" or "gone"; no login
      const { here, device } = body;
      if (typeof here !== 'boolean' || !/^[0-9a-f-]{36}$/.test(device)) return json(400, { error: 'bad request' });
      return updateSpot(e.pathParameters.id, {
        UpdateExpression: here ? 'SET lastSeenAt = :now REMOVE goneBy' : 'ADD goneBy :d',
        ConditionExpression: '#s = :open OR #s = :claimed', // also fails if there is no such spot
        ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ...(here ? { ':now': now } : { ':d': new Set([device]) }) },
      }, 'This spot is already closed.');
    }
    case 'POST /spots/{id}/claim':
      return updateSpot(e.pathParameters.id, {
        UpdateExpression: 'SET #s = :claimed, claimedBy = :me, claimExpiresAt = :exp',
        ConditionExpression: 'attribute_exists(spotId) AND (#s = :open OR (#s = :claimed AND claimExpiresAt < :now))',
        ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ':me': me, ':exp': now + 3 * 3600e3, ':now': now },
      }, 'Someone else is already helping here.');
    case 'POST /spots/{id}/release': // "I can't go anymore"
      return updateSpot(e.pathParameters.id, {
        UpdateExpression: 'SET #s = :open REMOVE claimedBy, claimExpiresAt',
        ConditionExpression: '#s = :claimed AND claimedBy = :me',
        ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ':me': me },
      }, 'This spot is no longer yours.');
    case 'POST /spots/{id}/done': {
      const { afterPhotoKey } = body;
      if (!PHOTO_KEY.test(afterPhotoKey)) return json(400, { error: 'An after-photo is needed.' });
      // Checked before the photo work so strangers' spots cost nothing; the write below checks again
      const { Item: spot } = await ddb.send(new GetCommand({ TableName: process.env.SPOTS_TABLE, Key: { spotId: e.pathParameters.id } }));
      if (spot?.status !== 'CLAIMED' || spot.claimedBy !== me) return json(409, { error: NOT_YOURS });
      const { key } = await publishPhoto(afterPhotoKey, { needAnimal: false });
      return updateSpot(e.pathParameters.id, {
        UpdateExpression: 'SET #s = :done, afterPhoto = :a, doneAt = :now',
        ConditionExpression: '#s = :claimed AND claimedBy = :me',
        ExpressionAttributeValues: { ':done': 'DONE', ':claimed': 'CLAIMED', ':me': me, ':a': key, ':now': now },
      }, NOT_YOURS);
    }
    case 'GET /volunteer': { // my settings and the spots I'm helping
      const [{ Item }, spots] = await Promise.all([
        ddb.send(new GetCommand({ TableName: process.env.VOLUNTEERS_TABLE, Key: { sub: me } })), scanAll(process.env.SPOTS_TABLE)]);
      return json(200, { lat: Item?.lat ?? null, lon: Item?.lon ?? null, alerts: Item?.alerts ?? false,
        claims: spots.filter(s => s.status === 'CLAIMED' && s.claimedBy === me && !claimExpired(s)).map(s => s.spotId) });
    }
    case 'POST /volunteer': {
      const { lat, lon, alerts = false } = body;
      if (!within(lat, 90) || !within(lon, 180)) return json(400, { error: 'Set your location first.' });
      const TableName = process.env.VOLUNTEERS_TABLE;
      let { Item: { subscriptionArn } = {} } = await ddb.send(new GetCommand({ TableName, Key: { sub: me } }));
      if (alerts && !subscriptionArn) // SNS emails a confirmation link; the filter makes each email personal
        ({ SubscriptionArn: subscriptionArn } = await sns.send(new SubscribeCommand({ TopicArn: process.env.ALERTS_TOPIC,
          Protocol: 'email', Endpoint: claims.email, ReturnSubscriptionArn: true,
          Attributes: { FilterPolicy: JSON.stringify({ volunteer: [me] }) } })));
      if (!alerts && subscriptionArn) {
        // Unconfirmed subscriptions can't be removed, but with alerts off we never send to them
        await sns.send(new UnsubscribeCommand({ SubscriptionArn: subscriptionArn })).catch(err => console.warn('unsubscribe', err.name));
        subscriptionArn = undefined;
      }
      await ddb.send(new PutCommand({ TableName, Item: { sub: me, email: claims.email, lat, lon, alerts: alerts === true,
        ...(subscriptionArn && { subscriptionArn }) } }));
      return json(200, { lat, lon, alerts: alerts === true });
    }
  }
  return json(404, { error: 'not found' });
}
