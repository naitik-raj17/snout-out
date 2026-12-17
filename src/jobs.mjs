import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, scanAll } from './lib/db.mjs';
import { isGone, isOpen, metresBetween } from './lib/spots.mjs';
import { getForecast } from './lib/forecast.mjs';

const sns = new SNSClient({});
const COLD = 6, NEARBY = 10_000; // degrees C, metres

// Every 15 minutes: reopen spots whose 3-hour claim ran out
export async function expire() {
  const now = Date.now(), TableName = process.env.SPOTS_TABLE;
  const late = (await scanAll(TableName)).filter(s => s.status === 'CLAIMED' && s.claimExpiresAt < now);
  for (const s of late) await ddb.send(new UpdateCommand({ TableName, Key: { spotId: s.spotId },
    UpdateExpression: 'SET #s = :o REMOVE claimedBy, claimExpiresAt',
    ConditionExpression: '#s = :c AND claimExpiresAt < :now', // skip if claimed again meanwhile
    ExpressionAttributeNames: { '#s': 'status' },
    ExpressionAttributeValues: { ':o': 'OPEN', ':c': 'CLAIMED', ':now': now } }))
    .catch(e => { if (e.name !== 'ConditionalCheckFailedException') throw e; });
  return { reopened: late.length };
}

// 7 PM: on a cold night, email each volunteer the open spots within 10 km of them
export const nudge = () => runNudge();

// The demo button passes a forced temperature and ONE email address. Only then are demo spots included,
// so nobody else ever gets an email about a made-up animal.
export async function runNudge({ forcedMin, onlyEmail } = {}) {
  const [spots, volunteers] = await Promise.all([scanAll(process.env.SPOTS_TABLE), scanAll(process.env.VOLUNTEERS_TABLE)]);
  const open = spots.filter(s => isOpen(s) && !isGone(s) && (onlyEmail || !s.demo));
  const forecasts = {}; // one forecast per ~11 km square
  const result = { emailed: 0, warm: 0, nothingNearby: 0, failed: 0 };
  for (const v of volunteers.filter(v => v.alerts && (!onlyEmail || v.email === onlyEmail))) {
    try {
      const near = open.map(s => ({ ...s, km: metresBetween(v, s) / 1000 })).filter(s => s.km * 1000 <= NEARBY)
        .sort((a, b) => b.urgent - a.urgent || a.km - b.km);
      if (!near.length) { result.nothingNearby++; continue; }
      const { minTemp } = forcedMin != null ? { minTemp: forcedMin } : await (forecasts[`${v.lat.toFixed(1)}_${v.lon.toFixed(1)}`] ??= getForecast(v.lat, v.lon));
      if (minTemp > COLD) { result.warm++; continue; }
      const t = Math.round(minTemp), n = near.length === 1 ? '1 spot needs' : `${near.length} spots need`;
      const lines = near.slice(0, 10).map(s => `- ${s.animals} animal${s.animals === 1 ? '' : 's'}${s.injured ? ', INJURED' : s.urgent ? ', TINY SNOUTS' : ''}, ` +
        `${s.km.toFixed(1)} km away: ${process.env.APP_URL}/#/spot/${s.spotId}`);
      await sns.send(new PublishCommand({ TopicArn: process.env.ALERTS_TOPIC,
        Subject: `Snout Out: ${n} help tonight (${t} C)`, // SNS subjects must be plain ASCII
        Message: `Tonight drops to about ${t} °C near you. ${n} help:\n\n${lines.join('\n')}\n\n` +
          "Leave bedding and food nearby. Never touch an animal you don't know.",
        MessageAttributes: { volunteer: { DataType: 'String', StringValue: v.sub } } }));
      result.emailed++;
    } catch (e) { console.error('nudge failed for one volunteer', e); result.failed++; }
  }
  console.log(JSON.stringify(result));
  return result;
}
