import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb } from './db.mjs';
import { getForecast } from './forecast.mjs';

// Boops needed for: Pup Scout, Boop Buddy, Snug Captain, Head Snoot (the app has the names)
export const LEVELS = [0, 100, 300, 700];
export function levelOf(boops = 0) {
  const number = LEVELS.filter(n => boops >= n).length;
  return { number, from: LEVELS[number - 1], to: LEVELS[number] ?? null };
}

const hourIST = () => new Date(Date.now() + 5.5 * 3600e3).getUTCHours();

// Called once per finished spot: the DONE write only succeeds once
export async function award(me, spot, { box }) {
  const TableName = process.env.VOLUNTEERS_TABLE, Key = { sub: me }, boops = 50 + (spot.urgent || spot.injured ? 10 : 0);
  const { Attributes: v } = await ddb.send(new UpdateCommand({ TableName, Key, ReturnValues: 'ALL_NEW',
    UpdateExpression: 'ADD boops :b, helped :one, snouts :n', ExpressionAttributeValues: { ':b': boops, ':one': 1, ':n': spot.animals } }));
  const cold = await getForecast(spot.lat, spot.lon).then(f => f.minTemp <= 6, () => false);
  const earned = { firstBoop: true, nightHowler: hourIST() >= 22 || hourIST() < 5, snugMaker: v.helped >= 5, coldSnap: cold, boxBarker: box === true };
  const badges = Object.keys(earned).filter(b => earned[b] && !v.badges?.has(b));
  if (badges.length) await ddb.send(new UpdateCommand({ TableName, Key, UpdateExpression: 'ADD badges :b', ExpressionAttributeValues: { ':b': new Set(badges) } }));
  return { boops, badges };
}
