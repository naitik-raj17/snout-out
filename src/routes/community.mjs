import { DeleteCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { change, ddb, getItem, scanAll } from '../lib/db.mjs';
import { HttpError, bad, wholeNumber } from '../lib/http.mjs';

const needs = () => process.env.NEEDS_TABLE;
// "owed" holds who still has to deliver how much. It has user ids in it, so it never leaves the server.
const publicNeed = ({ owed, ...n }) => n;

async function withCounts(event) {
  const rows = [];
  let ExclusiveStartKey;
  do {
    const r = await ddb.send(new QueryCommand({ TableName: process.env.RSVPS_TABLE, ExclusiveStartKey, KeyConditionExpression: 'eventId = :e', ExpressionAttributeValues: { ':e': event.eventId } }));
    rows.push(...(r.Items ?? [])); ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return { ...event, rsvps: rows.length, blankets: rows.reduce((n, r) => n + (r.blankets ?? 0), 0) };
}

export const routes = {
  'GET /needs': async () => (await scanAll(needs())).map(publicNeed),
  'POST /needs/{id}/pledge': async ({ id, me, body: { qty } }) => {
    const need = await getItem(needs(), { needId: id });
    if (!need) throw new HttpError(404, 'This need is no longer listed.');
    bad(wholeNumber(qty, need.qty), 'Choose how many you can bring.');
    // Fails if someone else's pledge got in first and there is no longer room for this one
    return publicNeed(await change(needs(), { needId: id }, { UpdateExpression: 'SET pledged = pledged + :q, owed.#me = if_not_exists(owed.#me, :zero) + :q',
      ConditionExpression: 'qty = :qty AND pledged <= :room', ExpressionAttributeNames: { '#me': me },
      ExpressionAttributeValues: { ':q': qty, ':zero': 0, ':qty': need.qty, ':room': need.qty - qty } }, 'That is more than is still needed. Try a smaller number.'));
  },
  'POST /needs/{id}/delivered': async ({ id, me, body: { qty } }) => { // only what you pledged yourself
    bad(wholeNumber(qty, 1000), 'Choose how many you delivered.');
    return publicNeed(await change(needs(), { needId: id }, { UpdateExpression: 'SET delivered = delivered + :q, owed.#me = owed.#me - :q',
      ConditionExpression: 'owed.#me >= :q', ExpressionAttributeNames: { '#me': me }, ExpressionAttributeValues: { ':q': qty } }, 'You have not pledged that many.'));
  },
  'GET /events': async ({ now }) => Promise.all((await scanAll(process.env.EVENTS_TABLE)).filter(e => e.startsAt > now - 6 * 3600e3)
    .sort((a, b) => a.startsAt - b.startsAt).map(withCounts)),
  'POST /events/{id}/rsvp': async ({ id, me, now, body: { going = true, blanket = false } }) => {
    const event = await getItem(process.env.EVENTS_TABLE, { eventId: id }), TableName = process.env.RSVPS_TABLE;
    if (!event || event.startsAt < now) throw new HttpError(409, 'This event is over.');
    if (going) await ddb.send(new PutCommand({ TableName, Item: { eventId: id, sub: me, blankets: blanket === true ? 1 : 0, ...(event.demo && { demo: true }) } }));
    else await ddb.send(new DeleteCommand({ TableName, Key: { eventId: id, sub: me } }));
    return withCounts(event);
  },
};
