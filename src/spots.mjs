import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const cellOf = (lat, lon) => `${lat.toFixed(3)}_${lon.toFixed(3)}`; // about 100 m

const HOUR = 3600e3;
const lastSeen = s => s.lastSeenAt ?? s.reportedAt;
export const claimExpired = s => s.status === 'CLAIMED' && s.claimExpiresAt < Date.now();
export const isOpen = s => s.status === 'OPEN' || claimExpired(s);
// An open spot leaves the map when two people say the animals are gone, or nobody has seen them for 48 hours
export const isGone = s => isOpen(s) && ((s.goneBy?.size ?? 0) >= 2 || lastSeen(s) < Date.now() - 48 * HOUR);

export function metresBetween(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// The closest unfinished spot within 100 m, seen in the last 6 hours.
// Looks in this cell and its 8 neighbours, so a cell edge can't split one group in two.
async function nearbySpot(lat, lon) {
  const cells = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => cellOf(lat + i * 0.001, lon + j * 0.001)));
  const found = await Promise.all(cells.map(cell => ddb.send(new QueryCommand({ TableName: process.env.SPOTS_TABLE,
    IndexName: 'cell-index', KeyConditionExpression: 'cell = :c', ExpressionAttributeValues: { ':c': cell } }))));
  return found.flatMap(r => r.Items ?? [])
    .filter(s => s.status !== 'DONE' && !isGone(s) && lastSeen(s) > Date.now() - 6 * HOUR)
    .map(s => ({ ...s, away: metresBetween(s, { lat, lon }) }))
    .filter(s => s.away <= 100).sort((a, b) => a.away - b.away)[0];
}

export async function createOrMergeSpot({ lat, lon, photoKey, note, urgent, animals }) {
  const TableName = process.env.SPOTS_TABLE, match = await nearbySpot(lat, lon);
  if (match) { // same animals, reported again: add the photo, count the report
    try {
      const { Attributes } = await ddb.send(new UpdateCommand({ TableName, Key: { spotId: match.spotId },
        UpdateExpression: 'SET photos = list_append(photos, :p), reports = reports + :one, urgent = :u, animals = :a, note = :n, lastSeenAt = :now REMOVE goneBy',
        ConditionExpression: '#s <> :done',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':p': [photoKey], ':one': 1, ':done': 'DONE', ':u': match.urgent || urgent,
          ':a': Math.max(match.animals, animals), ':n': match.note || note, ':now': Date.now() },
        ReturnValues: 'ALL_NEW' }));
      return { ...Attributes, merged: true };
    } catch (e) { // closed a moment ago: these animals need a new spot
      if (e.name !== 'ConditionalCheckFailedException') throw e;
    }
  }
  const spot = { spotId: randomUUID(), lat, lon, cell: cellOf(lat, lon), status: 'OPEN',
    urgent, animals, note, photos: [photoKey], reports: 1, reportedAt: Date.now(), lastSeenAt: Date.now() };
  await ddb.send(new PutCommand({ TableName, Item: spot }));
  return spot;
}

export async function scanAll(TableName) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const r = await ddb.send(new ScanCommand({ TableName, ExclusiveStartKey }));
    items.push(...(r.Items ?? []));
    ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}
