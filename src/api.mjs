import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, checkAnimal, createOrMergeSpot } from './spots.mjs';

// WHEN_REQUIRED: otherwise the SDK signs a checksum of an empty body into upload links
const s3 = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });
const Bucket = process.env.PHOTO_BUCKET;
const PHOTO_KEY = /^photos\/[0-9a-f-]{36}\.jpg$/;

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const view = key => key && getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: 3600 });
const within = (n, max) => typeof n === 'number' && Math.abs(n) <= max;

// What anyone may see. Never includes who claimed a spot (claimedBy is a Cognito user id).
const publicSpot = async s => ({ spotId: s.spotId, lat: s.lat, lon: s.lon, status: s.status, urgent: s.urgent,
  animals: s.animals, note: s.note, reports: s.reports, reportedAt: s.reportedAt,
  claimExpiresAt: s.claimExpiresAt, doneAt: s.doneAt,
  photoUrl: await view(s.photos.at(-1)), afterUrl: await view(s.afterPhoto) });

async function allSpots() {
  const spots = [];
  let ExclusiveStartKey;
  do {
    const r = await ddb.send(new ScanCommand({ TableName: process.env.SPOTS_TABLE, ExclusiveStartKey }));
    spots.push(...(r.Items ?? []));
    ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return spots;
}

export const handler = async (e) => {
  let body;
  try {
    const raw = e.isBase64Encoded ? Buffer.from(e.body, 'base64').toString() : e.body;
    body = JSON.parse(raw || '{}') ?? {};
  } catch { return json(400, { error: 'bad json' }); }

  switch (e.routeKey) {
    case 'POST /upload-url': {
      const key = `photos/${randomUUID()}.jpg`;
      const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: key, ContentType: 'image/jpeg' }), { expiresIn: 300 });
      return json(200, { key, url });
    }
    case 'POST /reports': {
      const { photoKey, lat, lon, note } = body;
      if (!PHOTO_KEY.test(photoKey) || !within(lat, 90) || !within(lon, 180))
        return json(400, { error: 'photo and location are needed' });
      let ai;
      try { ai = await checkAnimal(photoKey); }
      catch (err) {
        if (['InvalidS3ObjectException', 'InvalidImageFormatException', 'ImageTooLargeException'].includes(err.name))
          return json(400, { error: "We couldn't read this photo. Please take it again." });
        throw err;
      }
      if (!ai.animal) return json(422, { error: "We couldn't see a dog or cat in this photo." });
      const spot = await createOrMergeSpot({ lat, lon, photoKey, note: String(note ?? '').slice(0, 200), ...ai });
      return json(201, await publicSpot(spot));
    }
    case 'GET /spots': { // everything still needing help, plus spots closed in the last 24 hours
      const since = Date.now() - 24 * 3600e3;
      const recent = (await allSpots()).filter(s => s.status !== 'DONE' || s.doneAt > since);
      return json(200, await Promise.all(recent.map(publicSpot)));
    }
  }
  return json(404, { error: 'not found' });
};
