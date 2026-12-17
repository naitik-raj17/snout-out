import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { RekognitionClient, DetectLabelsCommand } from '@aws-sdk/client-rekognition';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const rek = new RekognitionClient({});

export const cellOf = (lat, lon) => `${lat.toFixed(3)}_${lon.toFixed(3)}`; // about 100 m

// Is there a dog or cat? Is it a baby?
export async function checkAnimal(key) {
  const { Labels = [] } = await rek.send(new DetectLabelsCommand({
    Image: { S3Object: { Bucket: process.env.PHOTO_BUCKET, Name: key } }, MaxLabels: 25, MinConfidence: 70 }));
  console.log('labels', JSON.stringify(Labels.map(l => [l.Name, Math.round(l.Confidence), l.Instances?.length ?? 0])));
  const names = Labels.map(l => l.Name);
  const count = n => Labels.find(l => l.Name === n)?.Instances?.length ?? 0;
  const animal = ['Dog', 'Cat', 'Puppy', 'Kitten'].some(n => names.includes(n));
  const animals = Math.max(count('Dog') + count('Cat'), animal ? 1 : 0);
  // Puppies score ~100 up close, but in wide shots of a litter only ~55, the same as adult dogs.
  // So a group of 3 or more is urgent too: a false alarm costs less than a missed litter.
  return { animal, animals, urgent: names.includes('Puppy') || names.includes('Kitten') || animals >= 3 };
}

// Tonight: always create. Friday: join a nearby open spot instead.
export async function createOrMergeSpot({ lat, lon, photoKey, note, urgent, animals }) {
  const spot = { spotId: randomUUID(), lat, lon, cell: cellOf(lat, lon), status: 'OPEN',
    urgent, animals, note, photos: [photoKey], reports: 1, reportedAt: Date.now() };
  await ddb.send(new PutCommand({ TableName: process.env.SPOTS_TABLE, Item: spot }));
  return spot;
}
