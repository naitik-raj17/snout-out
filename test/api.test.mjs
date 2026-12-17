// Local tests with AWS mocked out. Run: npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { RekognitionClient } from '@aws-sdk/client-rekognition';
import { S3Client } from '@aws-sdk/client-s3';
import jpeg from 'jpeg-js';
import { SNSClient } from '@aws-sdk/client-sns';
import { fakeDdb } from './fake-ddb.mjs';

Object.assign(process.env, { SPOTS_TABLE: 'S', VOLUNTEERS_TABLE: 'V', PHOTO_BUCKET: 'bucket', RESCUES_TABLE: 'R', HANDOFFS_TABLE: 'H', NEEDS_TABLE: 'N', EVENTS_TABLE: 'E', RSVPS_TABLE: 'P', ADMIN_KEY: 'test-admin-key-1234', AWS_REGION: 'ap-south-1',
  AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', ALERTS_TOPIC: 'topic', APP_URL: 'https://app.test' });
const { ddb } = await import('../src/lib/db.mjs');
const { createOrMergeSpot } = await import('../src/lib/spots.mjs');
const { hideFaces } = await import('../src/lib/photos.mjs');
const { expire, nudge } = await import('../src/jobs.mjs');
const { handler } = await import('../src/api.mjs');

const plain = { data: Buffer.alloc(40 * 40 * 4, 200), width: 40, height: 40 };
let db, spots, people, labels, faces, rekError, mail, minTemp, photoExists, saved;
beforeEach(() => { spots = []; people = []; db = { get S() { return spots; }, get V() { return people; }, R: [], H: [], N: [], E: [], P: [] }; ddb.send = fakeDdb(db); labels = []; faces = []; saved = []; rekError = null; mail = []; minTemp = 3; photoExists = true; });
S3Client.prototype.send = async ({ constructor: { name }, input }) => {
  if (name === 'PutObjectCommand') saved.push(input);
  if (name !== 'GetObjectCommand') return {};
  if (!photoExists) throw Object.assign(new Error('x'), { name: 'NoSuchKey' });
  return { ContentLength: 100, Body: { transformToByteArray: async () => jpeg.encode(plain, 90).data } };
};
SNSClient.prototype.send = async ({ constructor: { name }, input }) => { mail.push({ name, ...input }); return { SubscriptionArn: 'sub-arn' }; };
globalThis.fetch = async () => {
  const ist = d => new Date(Date.now() + 5.5 * 3600e3 + d * 864e5).toISOString().slice(0, 10);
  return { ok: true, json: async () => ({ hourly: { time: [`${ist(0)}T12:00`, `${ist(1)}T05:00`], temperature_2m: [-9, minTemp] } }) };
};
RekognitionClient.prototype.send = async c => { if (rekError) throw rekError; return c.constructor.name === 'DetectFacesCommand' ? { FaceDetails: faces } : { Labels: labels }; };
const label = (Name, boxes = 0) => ({ Name, Confidence: 95, Instances: Array(boxes).fill({}) });
const req = async (routeKey, body, sub, id, headers) => {
  const r = await handler({ routeKey, headers, pathParameters: { id, token: id },
    requestContext: sub && { authorizer: { jwt: { claims: { sub, email: `${sub}@example.com` } } } }, body: body && JSON.stringify(body) });
  return { code: r.statusCode, ...(Array.isArray(JSON.parse(r.body)) ? { list: JSON.parse(r.body) } : JSON.parse(r.body)) };
};
const photoKey = 'photos/123e4567-e89b-12d3-a456-426614174000.jpg';
const report = o => req('POST /reports', { photoKey, lat: 28.61, lon: 77.21, ...o });

test('upload link is a 5-minute S3 PUT without a checksum', async () => {
  const { key, url } = await req('POST /upload-url');
  assert.match(key, /^photos\/[0-9a-f-]{36}\.jpg$/);
  assert.match(url, /X-Amz-Expires=300/);
  assert.doesNotMatch(url, /checksum/i);
});

test('puppies are urgent and counted', async () => {
  labels = [label('Dog', 3), label('Puppy')];
  const r = await report({ note: 'x'.repeat(500) });
  assert.deepEqual([r.code, r.urgent, r.animals, r.note.length], [201, true, 3, 200]);
  assert.equal(spots[0].cell, '28.610_77.210');
});

test('a litter Rekognition only calls "Dog" is still urgent; a pair of adults is not', async () => {
  labels = [label('Dog', 3)];
  assert.equal((await report()).urgent, true);
  labels = [label('Dog', 2)];
  assert.equal((await report({ lat: 12.97 })).urgent, false);
});

test('adult cat is accepted, not urgent', async () => {
  labels = [label('Cat', 1)];
  const r = await report();
  assert.deepEqual([r.code, r.urgent, r.animals], [201, false, 1]);
});

test('a chair is rejected and nothing is saved', async () => {
  labels = [label('Chair', 1)];
  assert.equal((await report()).code, 422);
  assert.equal(spots.length, 0);
});

test('bad input and unreadable photos get a 400', async () => {
  for (const bad of [{ photoKey: 'other/x.jpg' }, { photoKey: undefined }, { lat: '28' }, { lat: 120 }, { lon: undefined }])
    assert.equal((await report(bad)).code, 400);
  rekError = Object.assign(new Error('x'), { name: 'InvalidImageFormatException' });
  assert.equal((await report()).code, 400);
  assert.equal((await handler({ routeKey: 'POST /reports', body: '{' })).statusCode, 400);
});

test('GET /spots hides old finished spots and who claimed', async () => {
  const s = { spotId: 'a', lat: 1, lon: 2, photos: [photoKey], status: 'CLAIMED', claimedBy: 'secret-sub', claimedName: 'Asha' };
  const day = 24 * 3600e3;
  spots = [s, { ...s, spotId: 'new', status: 'DONE', doneAt: Date.now() - 1000 }, { ...s, spotId: 'old', status: 'DONE', doneAt: Date.now() - 2 * day }];
  const { list } = await req('GET /spots');
  assert.deepEqual(list.map(x => x.spotId), ['a', 'new']);
  assert.doesNotMatch(JSON.stringify(list), /secret-sub|Asha/);
  assert.match(list[0].photoUrl, /X-Amz-Expires=3600/);
});

const base = { lat: 28.61, lon: 77.21, photoKey, note: '', urgent: false, animals: 1 };

test('a second report nearby joins the first, even across a cell edge', async () => {
  labels = [label('Dog', 1)];
  const a = await report({ lat: 28.61049 });
  const b = await report({ lat: 28.61051, note: 'near the gate', young: true }); // ~2 m away, different cell
  assert.deepEqual([a.merged, b.merged, b.reports, b.urgent, b.note], [false, true, 2, true, 'near the gate']);
  assert.equal(b.spotId, a.spotId);
  assert.equal((await report({ lat: 28.6125 })).merged, false); // ~220 m away
  assert.equal(spots.length, 2);
});

test('finished or old spots are not joined', async () => {
  const a = await createOrMergeSpot(base);
  spots[0].status = 'DONE';
  assert.notEqual((await createOrMergeSpot(base)).spotId, a.spotId);
  spots[1].lastSeenAt -= 7 * 3600e3;
  await createOrMergeSpot(base);
  assert.equal(spots.length, 3);
});

test('one claim wins, only the claimer can close, with a real photo', async () => {
  const { spotId } = await createOrMergeSpot(base);
  const claim = who => req('POST /spots/{id}/claim', {}, who, spotId);
  const done = (who, key = photoKey) => req('POST /spots/{id}/done', { afterPhotoKey: key }, who, spotId);
  assert.deepEqual((await Promise.all([claim('a'), claim('b')])).map(r => r.code).sort(), [200, 409]);
  assert.deepEqual((await req('GET /volunteer', null, 'a')).claims, [spotId]);
  assert.equal((await done('b')).code, 409);
  assert.equal((await done('a', 'nope')).code, 400);
  photoExists = false; assert.equal((await done('a')).code, 400); photoExists = true;
  const closed = await done('a');
  assert.deepEqual([closed.code, closed.status], [200, 'DONE']);
  assert.ok(closed.afterUrl);
  assert.equal((await claim('b')).code, 409);
});

test('an expired claim shows as open, can be taken over, and is reopened by the job', async () => {
  const { spotId } = await createOrMergeSpot(base);
  await req('POST /spots/{id}/claim', {}, 'a', spotId);
  spots[0].claimExpiresAt = Date.now() - 1;
  assert.equal((await req('GET /spots')).list[0].status, 'OPEN');
  assert.equal((await req('POST /spots/{id}/claim', {}, 'b', spotId)).code, 200);
  assert.deepEqual(await expire(), { reopened: 0 });
  spots[0].claimExpiresAt = Date.now() - 1;
  assert.deepEqual(await expire(), { reopened: 1 });
  assert.equal(spots[0].claimedBy, undefined);
});

test('cold-night email goes only to volunteers with open spots near them', async () => {
  await createOrMergeSpot({ ...base, animals: 2, urgent: true });
  await req('POST /volunteer', { lat: 28.62, lon: 77.2, alerts: true }, 'near');
  await req('POST /volunteer', { lat: 19.07, lon: 72.87, alerts: true }, 'mumbai');
  await req('POST /volunteer', { lat: 28.62, lon: 77.2, alerts: false }, 'quiet');
  assert.equal(mail.filter(m => m.name === 'SubscribeCommand').length, 2);
  mail = [];
  assert.deepEqual(await nudge(), { emailed: 1, warm: 0, nothingNearby: 1, failed: 0 });
  assert.equal(mail[0].MessageAttributes.volunteer.StringValue, 'near');
  assert.match(mail[0].Message, /2 animals, TINY SNOUTS, 1\.\d km away: https:\/\/app\.test\/#\/spot\//);
  mail = []; minTemp = 12;
  assert.equal((await nudge()).warm, 1);
  assert.equal(mail.length, 0);
  await req('POST /volunteer', { lat: 28.62, lon: 77.2, alerts: false }, 'near');
  assert.equal(mail[0].name, 'UnsubscribeCommand');
});

test('the public photo is a new copy with faces hidden', async () => {
  labels = [label('Dog', 1)];
  faces = [{ Confidence: 60, BoundingBox: { Left: 0.25, Top: 0.25, Width: 0.5, Height: 0.5 } }];
  const r = await report();
  assert.equal(r.facesHidden, 1);
  assert.match(spots[0].photos[0], /^spots\//); // never the uploaded file, which could still be swapped
  assert.equal(saved[0].Key, spots[0].photos[0]);
});

test('hideFaces flattens the face and leaves the rest alone', () => {
  const data = Buffer.from(Array.from({ length: 100 * 100 * 4 }, (_, i) => (i * 37) % 256)), before = Buffer.from(data);
  hideFaces({ data, width: 100, height: 100 }, [{ Left: 0.4, Top: 0.4, Width: 0.2, Height: 0.2 }]);
  const px = (b, x, y) => [...b.subarray((y * 100 + x) * 4, (y * 100 + x) * 4 + 3)];
  assert.deepEqual(px(data, 50, 50), px(data, 51, 51));
  assert.notDeepEqual(px(before, 50, 50), px(before, 51, 51));
  assert.deepEqual(px(data, 10, 10), px(before, 10, 10));
});

test('"gone" needs two people, and "still here" undoes it', async () => {
  const { spotId } = await createOrMergeSpot(base);
  const dev = n => `123e4567-e89b-12d3-a456-42661417400${n}`;
  const seen = (here, n) => req('POST /spots/{id}/seen', { here, device: dev(n) }, null, spotId);
  const shown = async () => (await req('GET /spots')).list.length;
  await seen(false, 1); await seen(false, 1);
  assert.equal(await shown(), 1); // the same phone twice doesn't count
  await seen(true, 2); await seen(false, 2);
  assert.equal(await shown(), 1);
  await seen(false, 3);
  assert.equal(await shown(), 0);
  await seen(true, 1);
  assert.equal(await shown(), 1);
  spots[0].lastSeenAt -= 49 * 3600e3;
  assert.equal(await shown(), 0);
  assert.equal((await req('POST /spots/{id}/seen', { here: 'yes', device: dev(1) }, null, spotId)).code, 400);
});

test('only the claimer can give up a claim', async () => {
  const { spotId } = await createOrMergeSpot(base);
  await req('POST /spots/{id}/claim', {}, 'a', spotId);
  assert.equal((await req('POST /spots/{id}/release', {}, 'b', spotId)).code, 409);
  assert.equal((await req('POST /spots/{id}/release', {}, 'a', spotId)).status, 'OPEN');
  assert.equal((await req('POST /spots/{id}/claim', {}, 'b', spotId)).code, 200);
});

const hurtSpot = async (o = {}) => { const s = await createOrMergeSpot({ ...base, injured: true, injuryReason: 'reporter' }); Object.assign(spots.find(x => x.spotId === s.spotId), o); return s.spotId; };
const rescue = (rescueId, dLat, o) => ({ rescueId, name: rescueId, phone: '+911', whatsapp: '+91 1', lat: base.lat + dLat, lon: base.lon, radiusKm: 10, active: true, ...o });

test('injured: the tick box or the AI hint sets it, and a second report keeps it', async () => {
  labels = [label('Dog', 1)];
  assert.equal((await report()).injured, false);
  const r = await report({ hurt: true });
  assert.deepEqual([r.merged, r.injured, r.injuryReason], [true, true, 'reporter']);
  spots.length = 0; labels = [label('Dog', 1), label('Wound')];
  assert.equal((await report()).injuryReason, 'ai');
});

test('handoff goes to the nearest active rescue, once', async () => {
  const id = await hurtSpot({ note: 'limping' });
  db.R.push(rescue('far', 0.05), rescue('near', 0.01), rescue('closed', 0, { active: false }), rescue('demo', 0, { demo: true }));
  const r = await req('POST /spots/{id}/handoff', {}, 'a', id), text = decodeURIComponent(r.whatsapp);
  assert.equal(r.rescue, 'near');
  assert.match(text, /^https:\/\/wa\.me\/911\?text=.*limping/s);
  assert.equal(db.H[0].token.length, 32); assert.ok(text.includes(`/#/case/${db.H[0].token}`));
  assert.equal((await req('POST /spots/{id}/handoff', {}, 'a', id)).whatsapp, r.whatsapp); // same person, message not sent yet
  assert.equal((await req('POST /spots/{id}/handoff', {}, 'b', id)).code, 409);
  const pub = (await req('GET /spots')).list[0];
  assert.deepEqual(pub.rescue, { name: 'near', phone: '+911', status: 'SENT' });
  assert.ok(!JSON.stringify(pub).includes(db.H[0].token));
});

test('real animals never go to a demo rescue, and unhurt spots have no handoff', async () => {
  db.R.push(rescue('demo', 0, { demo: true }));
  assert.equal((await req('POST /spots/{id}/handoff', {}, 'a', await hurtSpot())).code, 404);
  spots[0].injured = false;
  assert.equal((await req('POST /spots/{id}/handoff', {}, 'a', spots[0].spotId)).code, 409);
});

test('a rescue moves its case forward one step at a time, only with the secret link', async () => {
  const id = await hurtSpot(); db.R.push(rescue('near', 0));
  await req('POST /spots/{id}/handoff', {}, 'a', id);
  const { token } = db.H[0], move = (status, t = token) => req('POST /case/{token}', { status }, undefined, t);
  assert.equal((await req('GET /case/{token}', undefined, undefined, token)).status, 'SENT');
  assert.equal((await move('ON_THE_WAY')).code, 409);
  for (const s of ['ACCEPTED', 'ON_THE_WAY', 'PICKED_UP']) assert.equal((await move(s)).status, s);
  assert.equal((await move('ACCEPTED')).code, 409);
  assert.equal((await move('SENT')).code, 400);
  assert.equal((await move('ACCEPTED', 'x'.repeat(32))).code, 404);
});

test('blanket pledges never pass the target, and you deliver only what you pledged', async () => {
  db.N.push({ needId: 'n', item: 'blankets', qty: 20, pledged: 12, delivered: 0, owed: {} });
  const go = (action, qty, sub = 'a') => req(`POST /needs/{id}/${action}`, { qty }, sub, 'n');
  assert.equal((await go('pledge', 9)).code, 409);
  assert.equal((await go('pledge', 0)).code, 400);
  const r = await go('pledge', 8);
  assert.deepEqual([r.pledged, r.owed], [20, undefined]);
  assert.equal((await go('pledge', 1, 'b')).code, 409);
  assert.equal((await req('GET /volunteer', undefined, 'a')).pledges.n, 8);
  assert.equal((await go('delivered', 1, 'b')).code, 409);
  assert.equal((await go('delivered', 8)).delivered, 8);
  assert.equal((await go('delivered', 1)).code, 409);
});

test('Snoutfest counts each person once', async () => {
  db.E.push({ eventId: 'e', title: 'Snoutfest', startsAt: Date.now() + 1e6 }, { eventId: 'old', startsAt: 1 });
  const go = (body, sub = 'a') => req('POST /events/{id}/rsvp', body, sub, 'e');
  await go({ blanket: true });
  const r = await go({ blanket: true });
  assert.deepEqual([r.rsvps, r.blankets], [1, 1]);
  assert.equal((await go({}, 'b')).rsvps, 2);
  assert.equal((await go({ going: false })).rsvps, 1);
  assert.equal((await req('GET /events')).list.length, 1);
  assert.equal((await req('POST /events/{id}/rsvp', {}, 'a', 'old')).code, 409);
});

test('finishing a spot earns Boops once, and saving settings keeps them', async () => {
  const { spotId } = await createOrMergeSpot({ ...base, urgent: true });
  await req('POST /spots/{id}/claim', {}, 'a', spotId);
  const r = await req('POST /spots/{id}/done', { afterPhotoKey: photoKey, box: true }, 'a', spotId);
  assert.equal(r.earned.boops, 60);
  for (const b of ['firstBoop', 'coldSnap', 'boxBarker']) assert.ok(r.earned.badges.includes(b), b);
  assert.equal((await req('POST /spots/{id}/done', { afterPhotoKey: photoKey }, 'a', spotId)).code, 409);
  await req('POST /volunteer', { lat: 1, lon: 1, alerts: false }, 'a');
  const me = await req('GET /volunteer', undefined, 'a');
  assert.deepEqual([me.boops, me.helped, me.level.number, me.lat], [60, 1, 1, 1]);
});

test('Top Packs shows only people who said yes, by nickname', async () => {
  people.push({ sub: 'x', email: 'x@y.z', boops: 90 }, { sub: 'z', boops: 10, showMe: true, hostel: 'hostel 1', nickname: 'Zed' });
  await req('POST /quests', { nickname: 'Xen', hostel: 'Hostel 1', showMe: false }, 'x');
  assert.equal((await req('GET /packs')).scouts.length, 1);
  await req('POST /quests', { nickname: 'Xen', hostel: 'Hostel 1', showMe: true }, 'x');
  const r = await req('GET /packs');
  assert.deepEqual([r.packs.length, r.packs[0].boops, r.packs[0].scouts], [1, 100, 2]);
  assert.ok(!JSON.stringify(r).includes('x@y.z') && !JSON.stringify(r).includes('"sub"'));
  assert.equal((await req('POST /quests', { nickname: '<b>', hostel: 'Hostel 1' }, 'x')).code, 400);
});

test('Shiver spots groups repeat reports and drops one-offs', async () => {
  for (const [dLat, reports] of [[0, 2], [0.0015, 3], [0.05, 1]]) spots.push({ spotId: `${dLat}`, lat: base.lat + dLat, lon: base.lon, reports, reportedAt: Date.now() - 5 * 864e5, status: 'DONE', doneAt: 1, photos: [] });
  spots.push({ ...spots[0], spotId: 'old', reportedAt: Date.now() - 40 * 864e5 });
  const { places, points } = await req('GET /hotspots');
  assert.deepEqual([places.length, places[0].reports, points.length], [1, 5, 3]);
});

test('demo data stays out of real emails and real reports', async () => {
  const { spotId } = await createOrMergeSpot(base);
  spots[0].demo = true;
  assert.notEqual((await createOrMergeSpot(base)).spotId, spotId);
  spots.splice(1);
  people.push({ sub: 'v', email: 'v@example.com', lat: base.lat, lon: base.lon, alerts: true }, { sub: 'w', email: 'w@example.com', lat: base.lat, lon: base.lon, alerts: true });
  assert.equal((await nudge()).emailed, 0);
  minTemp = 20;
  const go = (body, key) => req('POST /demo/cold-night', body, undefined, undefined, { 'x-admin-key': key });
  assert.equal((await go({ email: 'v@example.com' }, 'wrong')).code, 403);
  assert.equal((await go({}, 'test-admin-key-1234')).code, 400);
  assert.equal((await go({ email: 'v@example.com' }, 'test-admin-key-1234')).emailed, 1);
  assert.equal(mail.filter(m => m.name === 'PublishCommand').length, 1);
});
