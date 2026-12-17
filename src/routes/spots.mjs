import { randomUUID } from 'node:crypto';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { change, getItem, scanAll } from '../lib/db.mjs';
import { HttpError, bad, within } from '../lib/http.mjs';
import { publishPhoto, s3 } from '../lib/photos.mjs';
import { award } from '../lib/quests.mjs';
import { rescueInfo } from '../lib/rescues.mjs';
import { claimExpired, createOrMergeSpot, isGone, metresBetween } from '../lib/spots.mjs';

const Bucket = process.env.PHOTO_BUCKET;
const NOT_YOURS = 'Only the volunteer who claimed this spot can close it.';
const PHOTO_KEY = /^photos\/[0-9a-f-]{36}\.jpg$/;
const DAY = 24 * 3600e3;

export const view = key => key && getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: 3600 });

// What anyone may see. Never includes who claimed a spot (claimedBy is a Cognito user id).
const publicSpot = async (s, rescue) => ({ spotId: s.spotId, lat: s.lat, lon: s.lon, status: claimExpired(s) ? 'OPEN' : s.status, urgent: s.urgent,
  animals: s.animals, note: s.note, reports: s.reports, reportedAt: s.reportedAt, lastSeenAt: s.lastSeenAt,
  claimExpiresAt: s.claimExpiresAt, doneAt: s.doneAt, injured: s.injured ?? false, injuryReason: s.injuryReason ?? undefined, rescue, demo: s.demo,
  photoUrl: await view(s.photos.at(-1)), afterUrl: await view(s.afterPhoto) });

const updateSpot = async (spotId, params, conflict) =>
  publicSpot(await change(process.env.SPOTS_TABLE, { spotId }, { ExpressionAttributeNames: { '#s': 'status' }, ...params }, conflict));

export const routes = {
  'POST /upload-url': async () => {
    const key = `photos/${randomUUID()}.jpg`;
    return { key, url: await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: key, ContentType: 'image/jpeg' }), { expiresIn: 300 }) };
  },
  'POST /reports': async ({ body: { photoKey, lat, lon, note, young, hurt } }) => {
    bad(PHOTO_KEY.test(photoKey) && within(lat, 90) && within(lon, 180), 'photo and location are needed');
    const ai = await publishPhoto(photoKey, { needAnimal: true });
    if (!ai.animal) throw new HttpError(422, "We couldn't see a dog or cat in this photo.");
    const spot = await createOrMergeSpot({ lat, lon, photoKey: ai.key, note: String(note ?? '').slice(0, 200),
      animals: ai.animals, urgent: ai.urgent || young === true, // the person there can see puppies the AI missed
      injured: hurt === true || ai.hurt, injuryReason: hurt === true ? 'reporter' : ai.hurt ? 'ai' : undefined });
    return { ...await publicSpot(spot), merged: Boolean(spot.merged), facesHidden: ai.facesHidden };
  },
  'GET /spots': async ({ now }) => { // everything still needing help, plus spots closed in the last 24 hours
    const recent = (await scanAll(process.env.SPOTS_TABLE)).filter(s => (s.status === 'DONE' ? s.doneAt > now - DAY : !isGone(s)));
    const rescues = await rescueInfo(recent);
    return Promise.all(recent.map(s => publicSpot(s, rescues[s.spotId])));
  },
  'GET /hotspots': async ({ now }) => { // "Shiver spots": places reported again and again in the last 30 days
    const month = (await scanAll(process.env.SPOTS_TABLE)).filter(s => s.reportedAt > now - 30 * DAY);
    const places = [];
    for (const s of month) {
      const near = places.find(p => metresBetween(p, s) < 300);
      if (near) { near.n++; near.lat += (s.lat - near.lat) / near.n; near.lon += (s.lon - near.lon) / near.n; near.reports += s.reports; near.demo ||= s.demo; }
      else places.push({ lat: s.lat, lon: s.lon, n: 1, reports: s.reports, demo: s.demo });
    }
    return { places: places.filter(p => p.reports >= 3 && p.n >= 2).sort((a, b) => b.reports - a.reports).slice(0, 10)
      .map(({ lat, lon, reports, demo }) => ({ lat, lon, reports, demo })), points: month.map(s => [s.lat, s.lon, s.reports]) };
  },
  'POST /spots/{id}/seen': async ({ id, now, body: { here, device } }) => { // a passer-by says "still here" or "gone"; no login
    bad(typeof here === 'boolean' && /^[0-9a-f-]{36}$/.test(device), 'bad request');
    return updateSpot(id, {
      UpdateExpression: here ? 'SET lastSeenAt = :now REMOVE goneBy' : 'ADD goneBy :d',
      ConditionExpression: '#s = :open OR #s = :claimed', // also fails if there is no such spot
      ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ...(here ? { ':now': now } : { ':d': new Set([device]) }) },
    }, 'This spot is already closed.');
  },
  'POST /spots/{id}/claim': ({ id, me, now }) => updateSpot(id, { // two people can never claim the same spot
    UpdateExpression: 'SET #s = :claimed, claimedBy = :me, claimExpiresAt = :exp',
    ConditionExpression: 'attribute_exists(spotId) AND (#s = :open OR (#s = :claimed AND claimExpiresAt < :now))',
    ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ':me': me, ':exp': now + 3 * 3600e3, ':now': now },
  }, 'Someone else is already helping here.'),
  'POST /spots/{id}/release': ({ id, me }) => updateSpot(id, { // "Pass the paw"
    UpdateExpression: 'SET #s = :open REMOVE claimedBy, claimExpiresAt',
    ConditionExpression: '#s = :claimed AND claimedBy = :me',
    ExpressionAttributeValues: { ':open': 'OPEN', ':claimed': 'CLAIMED', ':me': me },
  }, 'This spot is no longer yours.'),
  'POST /spots/{id}/done': async ({ id, me, now, body: { afterPhotoKey, box } }) => {
    bad(PHOTO_KEY.test(afterPhotoKey), 'An after-photo is needed.');
    // Checked before the photo work so strangers' spots cost nothing; the write below checks again
    const spot = await getItem(process.env.SPOTS_TABLE, { spotId: id });
    if (spot?.status !== 'CLAIMED' || spot.claimedBy !== me) throw new HttpError(409, NOT_YOURS);
    const { key } = await publishPhoto(afterPhotoKey, { needAnimal: false });
    const done = await updateSpot(id, {
      UpdateExpression: 'SET #s = :done, afterPhoto = :a, doneAt = :now',
      ConditionExpression: '#s = :claimed AND claimedBy = :me',
      ExpressionAttributeValues: { ':done': 'DONE', ':claimed': 'CLAIMED', ':me': me, ':a': key, ':now': now },
    }, NOT_YOURS);
    // The spot is closed either way; losing a few Boops must not look like a failed rescue
    return { ...done, earned: await award(me, spot, { box }).catch(err => { console.error('award failed', err); }) };
  },
};
