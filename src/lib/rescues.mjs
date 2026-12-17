import { scanAll } from './db.mjs';
import { metresBetween } from './spots.mjs';

export const STEPS = ['SENT', 'ACCEPTED', 'ON_THE_WAY', 'PICKED_UP'];

// The closest active rescue that covers this spot. A real animal is never sent to a demo rescue, or the other way round.
export const nearestRescue = (spot, rescues) => rescues
  .filter(r => r.active && !!r.demo === !!spot.demo)
  .map(r => ({ ...r, km: metresBetween(r, spot) / 1000 }))
  .filter(r => r.km <= r.radiusKm).sort((a, b) => a.km - b.km)[0];

// For each injured spot: who to call, and how far the handoff has got
export async function rescueInfo(spots) {
  const hurt = spots.filter(s => s.injured);
  if (!hurt.length) return {};
  const [rescues, handoffs] = await Promise.all([scanAll(process.env.RESCUES_TABLE), scanAll(process.env.HANDOFFS_TABLE)]);
  return Object.fromEntries(hurt.map(s => {
    const h = handoffs.find(x => x.spotId === s.spotId), r = h ? rescues.find(x => x.rescueId === h.rescueId) : nearestRescue(s, rescues);
    return [s.spotId, r && { name: r.name, phone: r.phone, status: h?.status ?? null }];
  }));
}
