import { randomBytes } from 'node:crypto';
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { change, ddb, getItem, scanAll } from '../lib/db.mjs';
import { HttpError, bad } from '../lib/http.mjs';
import { STEPS, nearestRescue } from '../lib/rescues.mjs';
import { view } from './spots.mjs';

const ALREADY = 'A rescue already has this case.';

const message = (spot, token) => [`Injured animal needs help (${spot.animals} at this spot).`, spot.note && `"${spot.note}"`,
  `Photo and updates: ${process.env.APP_URL}/#/case/${token}`, `Map: https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lon}`].filter(Boolean).join('\n');

// The secret link is the rescue's only key, so an unknown token and a wrong one look the same
async function findCase(token) {
  const missing = new HttpError(404, 'This case link is not valid.');
  if (!/^[\w-]{32}$/.test(token)) throw missing;
  const { Items } = await ddb.send(new QueryCommand({ TableName: process.env.HANDOFFS_TABLE, IndexName: 'token-index',
    KeyConditionExpression: '#t = :t', ExpressionAttributeNames: { '#t': 'token' }, ExpressionAttributeValues: { ':t': token } }));
  if (!Items?.[0]) throw missing;
  return Items[0];
}

export const routes = {
  'POST /spots/{id}/handoff': async ({ id, me, now }) => {
    const [spot, rescues, old] = await Promise.all([getItem(process.env.SPOTS_TABLE, { spotId: id }), scanAll(process.env.RESCUES_TABLE),
      getItem(process.env.HANDOFFS_TABLE, { spotId: id })]);
    if (!spot?.injured || spot.status === 'DONE') throw new HttpError(409, 'This spot has no injured animal waiting.');
    // They closed WhatsApp before sending? The same person can open the message again.
    if (old && !(old.status === 'SENT' && old.sentBy === me)) throw new HttpError(409, ALREADY);
    const rescue = old ? rescues.find(r => r.rescueId === old.rescueId) : nearestRescue(spot, rescues);
    if (!rescue) throw new HttpError(404, 'No rescue is listed near here yet. Please call one you know.');
    const token = old?.token ?? randomBytes(24).toString('base64url'); // 32 characters
    if (!old) {
      try {
        await ddb.send(new PutCommand({ TableName: process.env.HANDOFFS_TABLE, ConditionExpression: 'attribute_not_exists(spotId)',
          Item: { spotId: id, rescueId: rescue.rescueId, status: 'SENT', token, sentBy: me, createdAt: now, ...(spot.demo && { demo: true }) } }));
      } catch (e) { throw e.name === 'ConditionalCheckFailedException' ? new HttpError(409, ALREADY) : e; }
    }
    return { rescue: rescue.name, demo: rescue.demo, whatsapp: `https://wa.me/${rescue.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message(spot, token))}` };
  },
  'GET /case/{token}': async ({ token }) => {
    const h = await findCase(token);
    const [s, rescue] = await Promise.all([getItem(process.env.SPOTS_TABLE, { spotId: h.spotId }), getItem(process.env.RESCUES_TABLE, { rescueId: h.rescueId })]);
    if (!s) throw new HttpError(404, 'This case link is not valid.');
    return { status: h.status, rescue: rescue?.name, demo: h.demo, lat: s.lat, lon: s.lon, animals: s.animals, note: s.note, spotId: s.spotId,
      injuryReason: s.injuryReason, reportedAt: s.reportedAt, photoUrl: await view(s.photos.at(-1)) };
  },
  'POST /case/{token}': async ({ token, now, body: { status } }) => { // one step forward at a time, never back
    const step = STEPS.indexOf(status);
    bad(step > 0, 'bad status');
    const h = await findCase(token);
    const next = await change(process.env.HANDOFFS_TABLE, { spotId: h.spotId }, { UpdateExpression: 'SET #s = :to, updatedAt = :now',
      ConditionExpression: '#s = :from', ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: { ':to': status, ':from': STEPS[step - 1], ':now': now } }, 'This case has already moved on. Refresh to see where it is.');
    return { status: next.status };
  },
};
