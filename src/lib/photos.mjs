import { randomUUID } from 'node:crypto';
import { S3Client, DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { RekognitionClient, DetectFacesCommand, DetectLabelsCommand } from '@aws-sdk/client-rekognition';
import jpeg from 'jpeg-js';

// WHEN_REQUIRED: otherwise the SDK signs a checksum of an empty body into upload links
export const s3 = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });
const rek = new RekognitionClient({});
const Bucket = process.env.PHOTO_BUCKET;
const MAX_BYTES = 5 * 1024 * 1024; // Rekognition's limit for image bytes

export class PhotoError extends Error {}
const unreadable = () => new PhotoError("We couldn't read this photo. Please take it again.");

async function load(Key) {
  try {
    const { Body, ContentLength } = await s3.send(new GetObjectCommand({ Bucket, Key }));
    if (ContentLength > MAX_BYTES) throw new PhotoError('This photo is too large.');
    return Buffer.from(await Body.transformToByteArray());
  } catch (e) {
    if (e.name === 'NoSuchKey') throw new PhotoError('The photo did not upload. Please try again.');
    throw e;
  }
}

// Is there a dog or cat? Is it a baby?
async function checkAnimal(Bytes) {
  const { Labels = [] } = await rek.send(new DetectLabelsCommand({ Image: { Bytes }, MaxLabels: 25, MinConfidence: 70 }));
  console.log('labels', JSON.stringify(Labels.map(l => [l.Name, Math.round(l.Confidence), l.Instances?.length ?? 0])));
  const names = Labels.map(l => l.Name);
  const count = n => Labels.find(l => l.Name === n)?.Instances?.length ?? 0;
  const animal = ['Dog', 'Cat', 'Puppy', 'Kitten'].some(n => names.includes(n));
  const animals = Math.max(count('Dog') + count('Cat'), animal ? 1 : 0);
  // Puppies score ~100 up close, but in wide shots of a litter only ~55, the same as adult dogs.
  // So a group of 3 or more is urgent too: a false alarm costs less than a missed litter.
  const hurt = ['Blood', 'Wound', 'Injury'].some(n => names.includes(n)); // a hint only: AI isn't a vet
  return { animal, animals, hurt, urgent: names.includes('Puppy') || names.includes('Kitten') || animals >= 3 };
}

// Replaces each face (plus a margin) with a few large flat blocks, which can't be reversed
export function hideFaces({ data, width, height }, boxes) {
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor((b.Left - b.Width * 0.2) * width)), x1 = Math.min(width, Math.ceil((b.Left + b.Width * 1.2) * width));
    const y0 = Math.max(0, Math.floor((b.Top - b.Height * 0.2) * height)), y1 = Math.min(height, Math.ceil((b.Top + b.Height * 1.2) * height));
    const size = Math.max(4, Math.ceil(Math.max(x1 - x0, y1 - y0) / 5));
    for (let by = y0; by < y1; by += size) for (let bx = x0; bx < x1; bx += size) {
      const ex = Math.min(bx + size, x1), ey = Math.min(by + size, y1), sum = [0, 0, 0];
      for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++)
        for (let c = 0; c < 3; c++) sum[c] += data[(y * width + x) * 4 + c];
      const n = (ex - bx) * (ey - by);
      for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++)
        for (let c = 0; c < 3; c++) data[(y * width + x) * 4 + c] = sum[c] / n;
    }
  }
}

async function blurFaces(Bytes) {
  const { FaceDetails = [] } = await rek.send(new DetectFacesCommand({ Image: { Bytes } }));
  // No confidence cutoff: turned-away faces score under 90, and animals are rarely mistaken for people
  const boxes = FaceDetails.map(f => f.BoundingBox);
  if (!boxes.length) return { bytes: Bytes, facesHidden: 0 };
  let image;
  try { image = jpeg.decode(Bytes, { maxResolutionInMP: 20, maxMemoryUsageInMB: 400 }); } catch { throw unreadable(); }
  hideFaces(image, boxes);
  return { bytes: jpeg.encode({ data: image.data, width: image.width, height: image.height }, 85).data, facesHidden: boxes.length };
}

// Checks an uploaded photo and saves the version the public may see under a new key.
// The upload link stays valid for 5 minutes, so we never show the uploaded file itself:
// someone could swap it after the check.
export async function publishPhoto(uploadKey, { needAnimal }) {
  const original = await load(uploadKey);
  let ai, safe;
  try {
    [ai, safe] = await Promise.all([needAnimal ? checkAnimal(original) : {}, blurFaces(original)]);
  } catch (e) {
    if (['InvalidImageFormatException', 'ImageTooLargeException', 'InvalidParameterException'].includes(e.name)) throw unreadable();
    throw e;
  }
  if (needAnimal && !ai.animal) return ai;
  const key = `spots/${randomUUID()}.jpg`;
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: safe.bytes, ContentType: 'image/jpeg' }));
  await s3.send(new DeleteObjectCommand({ Bucket, Key: uploadKey }));
  return { ...ai, key, facesHidden: safe.facesHidden };
}
