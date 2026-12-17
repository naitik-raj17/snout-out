import { useState } from 'react'
import { GetApp } from './GetApp.jsx'
import { kindOf, metresBetween, needsHelp } from './spot.js'
import { useT } from './i18n.js'
import { Photo } from './parts.jsx'
import { Card, Dog, Icon, Logo } from './ui.jsx'

const NEAR = 5000

export function Hero({ spots, loc, low }) {
  const t = useT(), snouts = spots?.filter(s => needsHelp(s) && (!loc || metresBetween(loc, s) < NEAR)).reduce((n, s) => n + s.animals, 0)
  return <header className="hero"><div><Logo /><h1>{t('brr')}</h1><p>{spots ? t('needHelp', snouts, !!loc) : t('loading')}</p></div>
    {low != null && <span className="chip"><b>{low}°C</b>{t('tonight')}</span>}</header>
}

function SpotCard({ s, loc }) {
  const t = useT(), kind = kindOf(s), done = s.status === 'DONE'
  return <Card tag={t(kind)} kind={kind} className="spot-card" data-id={s.spotId}>
    {s.injured && !done && <span className="tag corner left INJURED">{t('INJURED')}</span>}
    <div className="spot-row"><Photo small className={kind} spot={s} src={done && s.afterUrl ? s.afterUrl : s.photoUrl} />
      <div><a className="name" href={`#/spot/${s.spotId}`}>{s.note || t('animals', s.animals)}</a>
        <small>{[s.note && t('animals', s.animals), loc && t('km', metresBetween(loc, s)), t.ago(done ? s.doneAt : s.lastSeenAt ?? s.reportedAt)].filter(Boolean).join(' · ')}</small></div></div>
    {needsHelp(s) && <a className="btn dark small" href={`#/spot/${s.spotId}/go`}>{t('help')}</a>}
    {s.status === 'CLAIMED' && <div className="held"><span>{t('held')}</span><span>{t.timeLeft(s.claimExpiresAt)} {t('leftWord')}</span></div>}
    {done && <a className="more" href={`#/spot/${s.spotId}`}>{t('compare')}</a>}
  </Card>
}

function LocationHelp({ gps }) {
  const t = useT(), [hidden, setHidden] = useState(() => sessionStorage.getItem('noLoc') === '1')
  const key = { ask: 'locAsk', blocked: 'locBlocked', failed: 'locFailed' }[gps.status]
  if (!key || hidden) return null
  return <Card className="loc-help" role="status"><h2>{t(key)}</h2><p>{t(key + 'Sub')}</p>
    <div className="row">{gps.status !== 'blocked' && <button className="btn yellow small" onClick={gps.start}><Icon name="locate" />{t(gps.status === 'ask' ? 'locOn' : 'retry')}</button>}
      <button className="link" onClick={() => { sessionStorage.setItem('noLoc', '1'); setHidden(true) }}>{t('notNow')}</button></div></Card>
}

export default function Home({ spots, error, gps, filter, setFilter, findMe, asked }) {
  const t = useT(), { loc } = gps
  const shown = spots?.filter(s => filter === 'all' || (filter === 'urgent' ? kindOf(s) === 'URGENT' : !loc || metresBetween(loc, s) < NEAR))
  if (filter === 'near' && loc) shown?.sort((a, b) => metresBetween(loc, a) - metresBetween(loc, b))
  return <div className="stack">
    {spots?.length > 0 && <div className="filters" role="group">
      {[['all', 'all'], ['urgent', 'urgentOnly'], ['near', 'nearMe']].map(([k, label]) => <button key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); if (k === 'near' && !loc) findMe() }}>{t(label)}</button>)}</div>}
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    <LocationHelp key={asked} gps={gps} />
    {!spots && !error && <p>{t('loading')}</p>}
    {spots?.length === 0 && <Card className="empty"><Dog asleep /><h2>{t('emptyTitle')}</h2><p>{t('empty')}</p><a className="btn pink" href="#/report"><Icon name="camera" />{t('report')}</a></Card>}
    {spots?.length > 0 && shown.length === 0 && <p className="dashed">{t(filter === 'near' ? 'noneNear' : 'noneHere')}</p>}
    {shown?.map(s => <SpotCard key={s.spotId} s={s} loc={loc} />)}
    <div className="pair links"><a className="btn small" href="#/blankets"><Icon name="blanket" />{t('blankets')}</a><a className="btn small" href="#/snoutfest"><Icon name="paw" />{t('snoutfest')}</a></div>
    <Card><h2>{t('how')}</h2><ol className="bullets"><li>{t('how1')}</li><li>{t('how2')}</li><li>{t('how3')}</li></ol><p>{t('safety')}</p></Card>
    <GetApp />
    <p className="center"><b>{t('tagline')}</b></p>
  </div>
}
