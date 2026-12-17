// Local tests with AWS mocked out. Run: npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { RekognitionClient } from '@aws-sdk/client-rekognition';

Object.assign(process.env, { SPOTS_TABLE: 'S', VOLUNTEERS_TABLE: 'V', PHOTO_BUCKET: 'bucket', AWS_REGION: 'ap-south-1',
  AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test' });
const { ddb } = await import('../src/spots.mjs');
const { handler } = await import('../src/api.mjs');

let spots, labels, rekError;
beforeEach(() => { spots = []; labels = []; rekError = null; });
ddb.send = async ({ constructor: { name }, input }) => {
  if (name === 'PutCommand') spots.push(input.Item);
  return { Items: spots };
};
RekognitionClient.prototype.send = async () => { if (rekError) throw rekError; return { Labels: labels }; };
const label = (Name, boxes = 0) => ({ Name, Confidence: 95, Instances: Array(boxes).fill({}) });
const req = async (routeKey, body) => {
  const r = await handler({ routeKey, body: body && JSON.stringify(body) });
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
  assert.equal((await report()).urgent, false);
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
  rekError = Object.assign(new Error('x'), { name: 'InvalidS3ObjectException' });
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
