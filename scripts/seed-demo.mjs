// Fills the app with made-up data for a demo. Everything is marked demo: true; scripts/reset-demo.mjs removes it.
// Usage: DEMO_LAT=26.9124 DEMO_LON=75.7873 node scripts/seed-demo.mjs      (those are the defaults: Jaipur)
// Run it again just before presenting: times are relative to now, and claims run out after an hour or two.
import { randomBytes } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { Bucket, appUrl, put, removeDemo, s3 } from './stack.mjs'

const LAT = Number(process.env.DEMO_LAT ?? 26.9124), LON = Number(process.env.DEMO_LON ?? 75.7873)
if (!(Math.abs(LAT) <= 90 && Math.abs(LON) <= 180)) throw new Error('DEMO_LAT and DEMO_LON must be numbers')
const now = Date.now(), MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR

// Same numbers every run, so the demo map always looks the same
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const at = (north, east) => ({ lat: +(LAT + north / 111320).toFixed(6), lon: +(LON + east / (111320 * Math.cos(LAT * Math.PI / 180))).toFixed(6) }) // metres
const around = (p, metres) => { const a = rnd() * 2 * Math.PI, r = Math.sqrt(rnd()) * metres; return at(p[0] + r * Math.sin(a), p[1] + r * Math.cos(a)) }

// Your own photos. Not under photos/: the bucket deletes that folder's files after a day.
// A photo named after a spot (demo-spot-03.jpg) goes on that spot only; the rest take turns on the others.
const dir = new URL('./demo-photos/', import.meta.url)
const files = (await readdir(dir).catch(() => [])).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort()
const uploaded = await Promise.all(files.map(async f => {
  const name = f.replace(/\.[^.]+$/, ''), ext = f.split('.').pop().toLowerCase().replace('jpg', 'jpeg'), Key = `spots/demo/${name}.${ext}`
  await s3.send(new PutObjectCommand({ Bucket, Key, Body: await readFile(new URL(f, dir)), ContentType: `image/${ext}` }))
  return [name, Key]
}))
const own = Object.fromEntries(uploaded.filter(([name]) => name.startsWith('demo-spot-')))
const photos = uploaded.filter(([name]) => !own[name]).map(([, Key]) => Key)
let n = 0
const photo = () => (photos.length ? photos[n++ % photos.length] : undefined)

const spot = (spotId, place, o) => {
  const p = own[spotId] ?? photo()
  return { spotId, ...place, cell: `${place.lat.toFixed(3)}_${place.lon.toFixed(3)}`, status: 'OPEN', urgent: false, animals: 1, note: '', injured: false, injuryReason: null,
    photos: p ? [p] : [], reports: 1, reportedAt: now - 20 * MIN, lastSeenAt: now - 10 * MIN, demo: true, ...o }
}
const claimed = (minsLeft, who) => ({ status: 'CLAIMED', claimedBy: who, claimExpiresAt: now + minsLeft * MIN })
// "Earlier today", but never before midnight and never in the future
const midnight = Math.floor((now + 5.5 * HOUR) / DAY) * DAY - 5.5 * HOUR
const done = (part, who) => { const doneAt = midnight + (now - midnight) * part; return { status: 'DONE', claimedBy: who, doneAt, reportedAt: doneAt - 50 * MIN, lastSeenAt: doneAt - 50 * MIN, afterPhoto: photo() } }

const spots = [
  spot('demo-spot-01', at(260, 180), { note: '3 puppies under the tea-stall bench', animals: 3, urgent: true, reports: 4, reportedAt: now - 35 * MIN }),
  spot('demo-spot-02', at(-640, 520), { note: '2 kittens behind the pharmacy', animals: 2, urgent: true, reports: 2 }),
  spot('demo-spot-03', at(820, -450), { note: 'Old dog shivering near the ATM', reports: 3, reportedAt: now - 70 * MIN }),
  spot('demo-spot-04', at(-300, -900), { note: 'Cat sleeping on a scooter, very cold', reportedAt: now - 8 * MIN, lastSeenAt: now - 8 * MIN }),
  spot('demo-spot-05', at(520, 980), { note: 'Two dogs by the bus stop', animals: 2, reports: 2, reportedAt: now - 90 * MIN, ...claimed(110, 'demo-1') }),
  spot('demo-spot-06', at(-1100, -260), { note: 'Mama dog with pups near the temple steps', animals: 4, urgent: true, reports: 3, reportedAt: now - 2 * HOUR, ...claimed(75, 'demo-2') }),
  spot('demo-spot-07', at(1250, 300), { note: 'Brown dog outside the library', reportedAt: now - 60 * MIN, ...claimed(95, 'demo-3') }),
  spot('demo-spot-08', at(150, -520), { note: 'Puppy by the hostel gate', urgent: true, reports: 2, ...done(0.9, 'demo-1') }),
  spot('demo-spot-09', at(-480, 1150), { note: '3 dogs near the sweet shop', animals: 3, urgent: true, reports: 3, ...done(0.7, 'demo-4') }),
  spot('demo-spot-10', at(980, -1080), { note: 'White cat under a parked van', ...done(0.5, 'demo-2') }),
  spot('demo-spot-11', at(-1350, 640), { note: 'Two old dogs at the rickshaw stand', animals: 2, reports: 2, ...done(0.3, 'demo-5') }),
  spot('demo-spot-12', at(380, 620), { note: 'Limping dog near the vegetable market', injured: true, injuryReason: 'reporter', reports: 2, reportedAt: now - 55 * MIN }),
]

// 30 days of history around two places, so Shiver spots shows clear hotspots
const A = [300, 350], B = [-700, -500]
const past = Array.from({ length: 46 }, (_, i) => {
  const place = i < 24 ? around(A, 110) : i < 40 ? around(B, 100) : around([0, 0], 1900), doneAt = now - (1.2 + rnd() * 28) * DAY
  return spot(`demo-past-${String(i + 1).padStart(2, '0')}`, place, { status: 'DONE', claimedBy: `demo-${1 + i % 8}`, animals: 1 + Math.floor(rnd() * 3), reports: 1 + Math.floor(rnd() * 3), reportedAt: doneAt - 70 * MIN, lastSeenAt: doneAt - 70 * MIN, doneAt, afterPhoto: photo() })
})

const rescues = [['1', 'Demo Paws Rescue', [600, 900]], ['2', 'Demo Tails Shelter', [-1500, -300]], ['3', 'Demo Street Friends', [1700, -1500]]]
  .map(([i, name, p]) => ({ rescueId: `demo-rescue-${i}`, name, phone: `+91000000000${i}`, whatsapp: `+91000000000${i}`, ...at(...p), radiusKm: 15, active: true, demo: true }))
const token = randomBytes(24).toString('base64url')
const handoffs = [{ spotId: 'demo-spot-12', rescueId: 'demo-rescue-1', status: 'ON_THE_WAY', token, sentBy: 'demo-3', createdAt: now - 40 * MIN, updatedAt: now - 12 * MIN, demo: true }]

const volunteers = [['Asha', 'Hostel 1', 820, 15, ['firstBoop', 'nightHowler', 'snugMaker', 'coldSnap', 'boxBarker']], ['Kabir', 'Hostel 2', 610, 11, ['firstBoop', 'snugMaker', 'coldSnap', 'nightHowler']],
  ['Meera', 'Hostel 1', 430, 8, ['firstBoop', 'snugMaker', 'boxBarker']], ['Dev', 'Hostel 3', 340, 6, ['firstBoop', 'snugMaker', 'nightHowler']], ['Zoya', 'Hostel 4', 290, 5, ['firstBoop', 'snugMaker']],
  ['Ishaan', 'Hostel 2', 170, 3, ['firstBoop', 'coldSnap']], ['Tara', 'Hostel 3', 110, 2, ['firstBoop']], ['Rohan', 'Hostel 4', 60, 1, ['firstBoop']]]
  .map(([nickname, hostel, boops, helped, badges], i) => ({ sub: `demo-${i + 1}`, nickname, hostel, showMe: true, boops, helped, snouts: Math.round(helped * 1.8), badges: new Set(badges), alerts: false, demo: true }))

const needs = [
  { needId: 'demo-need-1', rescueId: 'demo-rescue-1', rescue: 'Demo Paws Rescue', item: 'blankets', qty: 20, pledged: 12, delivered: 5, note: 'Old ones are fine. Clean and dry, please.', owed: {}, demo: true },
  { needId: 'demo-need-2', rescueId: 'demo-rescue-2', rescue: 'Demo Tails Shelter', item: 'food packs', qty: 10, pledged: 4, delivered: 1, note: 'Dry dog or cat food, sealed packs.', owed: {}, demo: true },
]

// Next Saturday, 4 PM in India, at least a day away
const ist = new Date(now + 5.5 * HOUR), daysAhead = ((6 - ist.getUTCDay() + 7) % 7) || 7
const startsAt = midnight + daysAhead * DAY + 16 * HOUR
const events = [{ eventId: 'demo-snoutfest', title: 'Snoutfest', startsAt, place: 'Demo Ground, near the main gate', ...at(-150, 250), demo: true }]
const rsvps = Array.from({ length: 23 }, (_, i) => ({ eventId: 'demo-snoutfest', sub: `demo-guest-${i + 1}`, blankets: i < 8 ? 2 : 1, demo: true })) // 23 people, 31 blankets

await removeDemo()
await Promise.all([put('Spots', [...spots, ...past]), put('Rescues', rescues), put('Handoffs', handoffs), put('Volunteers', volunteers), put('Needs', needs), put('Events', events), put('Rsvps', rsvps)])
console.log(`Demo data added around ${LAT}, ${LON}: ${spots.length} spots, ${past.length} past spots, ${uploaded.length} photos.`)
console.log(`App:         ${appUrl}\nRescue link: ${appUrl}/#/case/${token}`)
