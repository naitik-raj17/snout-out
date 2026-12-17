import { SNSClient, SubscribeCommand, UnsubscribeCommand } from '@aws-sdk/client-sns';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, getItem, scanAll } from '../lib/db.mjs';
import { bad, within } from '../lib/http.mjs';
import { levelOf } from '../lib/quests.mjs';
import { claimExpired } from '../lib/spots.mjs';

const sns = new SNSClient({});
const NAME = /^[\p{L}\p{M}\p{N} .'-]{2,24}$/u;
const table = () => process.env.VOLUNTEERS_TABLE;

export const routes = {
  'GET /volunteer': async ({ me }) => { // my settings, Boops, and what I've promised
    const [v = {}, spots, needs, events] = await Promise.all([getItem(table(), { sub: me }), scanAll(process.env.SPOTS_TABLE),
      scanAll(process.env.NEEDS_TABLE), scanAll(process.env.EVENTS_TABLE)]);
    const rsvps = await Promise.all(events.map(e => getItem(process.env.RSVPS_TABLE, { eventId: e.eventId, sub: me })));
    return { lat: v.lat ?? null, lon: v.lon ?? null, alerts: v.alerts ?? false,
      claims: spots.filter(s => s.status === 'CLAIMED' && s.claimedBy === me && !claimExpired(s)).map(s => s.spotId),
      boops: v.boops ?? 0, helped: v.helped ?? 0, snouts: v.snouts ?? 0, badges: [...(v.badges ?? [])], level: levelOf(v.boops),
      nickname: v.nickname ?? '', hostel: v.hostel ?? '', showMe: v.showMe ?? false,
      pledges: Object.fromEntries(needs.filter(n => n.owed?.[me] > 0).map(n => [n.needId, n.owed[me]])),
      rsvps: Object.fromEntries(rsvps.filter(Boolean).map(r => [r.eventId, { blankets: r.blankets }])) };
  },
  'POST /volunteer': async ({ me, claims, body: { lat, lon, alerts = false } }) => {
    bad(within(lat, 90) && within(lon, 180), 'Set your location first.');
    let { subscriptionArn } = await getItem(table(), { sub: me }) ?? {};
    if (alerts && !subscriptionArn) // SNS emails a confirmation link; the filter makes each email personal
      ({ SubscriptionArn: subscriptionArn } = await sns.send(new SubscribeCommand({ TopicArn: process.env.ALERTS_TOPIC,
        Protocol: 'email', Endpoint: claims.email, ReturnSubscriptionArn: true,
        Attributes: { FilterPolicy: JSON.stringify({ volunteer: [me] }) } })));
    if (!alerts && subscriptionArn) {
      // Unconfirmed subscriptions can't be removed, but with alerts off we never send to them
      await sns.send(new UnsubscribeCommand({ SubscriptionArn: subscriptionArn })).catch(err => console.warn('unsubscribe', err.name));
      subscriptionArn = undefined;
    }
    // Update, not replace: the same item also holds their Boops and badges
    await ddb.send(new UpdateCommand({ TableName: table(), Key: { sub: me },
      UpdateExpression: `SET email = :e, lat = :lat, lon = :lon, alerts = :a${subscriptionArn ? ', subscriptionArn = :arn' : ' REMOVE subscriptionArn'}`,
      ExpressionAttributeValues: { ':e': claims.email, ':lat': lat, ':lon': lon, ':a': alerts === true, ...(subscriptionArn && { ':arn': subscriptionArn }) } }));
    return { lat, lon, alerts: alerts === true };
  },
  'POST /quests': async ({ me, body }) => { // nickname and hostel; shown on Top Packs only if they say so
    const nickname = String(body.nickname ?? '').trim(), hostel = String(body.hostel ?? '').trim(), showMe = body.showMe === true;
    bad(NAME.test(nickname) && NAME.test(hostel), 'Use 2 to 24 letters or numbers for your nickname and hostel.');
    await ddb.send(new UpdateCommand({ TableName: table(), Key: { sub: me }, UpdateExpression: 'SET nickname = :n, hostel = :h, showMe = :s',
      ExpressionAttributeValues: { ':n': nickname, ':h': hostel, ':s': showMe } }));
    return { nickname, hostel, showMe };
  },
  'GET /packs': async () => { // public: only people who chose to be shown, and only their nickname
    const shown = (await scanAll(table())).filter(v => v.showMe && v.hostel && v.boops > 0), packs = {};
    for (const v of shown) {
      const p = packs[v.hostel.toLowerCase()] ??= { hostel: v.hostel, boops: 0, snouts: 0, scouts: 0 };
      p.boops += v.boops; p.snouts += v.snouts ?? 0; p.scouts++; if (v.demo) p.demo = true;
    }
    const top = list => list.sort((a, b) => b.boops - a.boops).slice(0, 10);
    return { packs: top(Object.values(packs)), scouts: top(shown.map(v => ({ nickname: v.nickname, hostel: v.hostel, boops: v.boops, level: levelOf(v.boops).number, demo: v.demo }))) };
  },
};
