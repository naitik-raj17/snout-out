const HOUR = 3600e3
export const needsHelp = s => s.status === 'OPEN'
export const isStale = s => s.status === 'OPEN' && Date.now() - (s.lastSeenAt ?? s.reportedAt) > 12 * HOUR
export const kindOf = s => s.status !== 'OPEN' ? s.status : isStale(s) ? 'STALE' : s.urgent ? 'URGENT' : 'OPEN'

const hurt = s => s.injured && s.status !== 'DONE' ? 0 : 1
const ORDER = ['URGENT', 'OPEN', 'STALE', 'CLAIMED', 'DONE']
export const sortSpots = spots => [...spots].sort((a, b) =>
  hurt(a) - hurt(b) || ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)) || b.reportedAt - a.reportedAt)

export const spotUrl = s => `${location.origin}/#/spot/${s.spotId}`
export const shareText = (s, t) => (s.status === 'DONE' ? t('shareDone') : t('shareText', s.animals, s.note))
export const whatsappUrl = (s, t) => 'https://wa.me/?text=' + encodeURIComponent(`${shareText(s, t)}\n${spotUrl(s)}`)

export function metresBetween(a, b) {
  const rad = Math.PI / 180, h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(h))
}
