const HOUR = 3600e3
export const needsHelp = s => s.status === 'OPEN'
export const isStale = s => s.status === 'OPEN' && Date.now() - (s.lastSeenAt ?? s.reportedAt) > 12 * HOUR
export const kindOf = s => s.status !== 'OPEN' ? s.status : isStale(s) ? 'STALE' : s.urgent ? 'URGENT' : 'OPEN'

const ORDER = ['URGENT', 'OPEN', 'STALE', 'CLAIMED', 'DONE']
export const sortSpots = spots => [...spots].sort((a, b) =>
  ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)) || b.reportedAt - a.reportedAt)

export const spotUrl = s => `${location.origin}/#/spot/${s.spotId}`
export const whatsappUrl = (s, t) => 'https://wa.me/?text=' + encodeURIComponent(
  s.status === 'DONE' ? t('shareDone', spotUrl(s)) : t('shareText', s.animals, s.note, spotUrl(s)))
