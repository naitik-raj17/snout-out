import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUser } from 'aws-amplify/auth'
import { Hub } from 'aws-amplify/utils'
import { call, here, steadySpot, tonightLow } from './api.js'
import { SpotMap } from './Maps.jsx'
import Report from './Report.jsx'
import Spot from './Spot.jsx'
import Settings from './Settings.jsx'
import { kindOf, metresBetween, needsHelp, sortSpots } from './spot.js'
import { LangContext, makeT, useT } from './i18n.js'
import { Card, Dog, Icon } from './ui.jsx'

const useHash = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/')
}

function SpotCard({ s, loc }) {
  const t = useT(), kind = kindOf(s), done = s.status === 'DONE'
  return <Card tag={t(kind)} kind={kind} className="spot-card">
    <a className="spot-link" href={`#/spot/${s.spotId}`}>
      <img src={done && s.afterUrl ? s.afterUrl : s.photoUrl} alt="" loading="lazy" />
      <span><strong>{s.note || t('animals', s.animals)}</strong>
        <small>{[s.note && t('animals', s.animals), loc && t('km', metresBetween(loc, s)), done ? t('closed', t.ago(s.doneAt)) : t('seen', t.ago(s.lastSeenAt ?? s.reportedAt))].filter(Boolean).join(' · ')}</small>
        {s.status === 'CLAIMED' && <small className="timer">{t.timeLeft(s.claimExpiresAt)} {t('leftWord')}</small>}
        {done && <small className="under">{t('compare')}</small>}</span>
    </a>
    {needsHelp(s) && <a className="btn dark small" href={`#/spot/${s.spotId}/go`}>{t('help')}</a>}
  </Card>
}

function Home({ spots, error, loc, filter, setFilter }) {
  const t = useT()
  const shown = spots?.filter(s => filter === 'all' || (filter === 'urgent' ? kindOf(s) === 'URGENT' : loc && metresBetween(loc, s) < 5000))
  if (filter === 'near' && loc) shown?.sort((a, b) => metresBetween(loc, a) - metresBetween(loc, b))
  return <div className="stack">
    {spots?.length > 0 && <div className="filters" role="group">
      {[['all', 'all'], ['urgent', 'urgentOnly'], ['near', 'nearMe']].map(([k, label]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t(label)}</button>)}</div>}
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {!spots && !error && <p>{t('loading')}</p>}
    {spots?.length === 0 && <Card className="empty"><Dog asleep /><h2>{t('emptyTitle')}</h2><p>{t('empty')}</p></Card>}
    {spots?.length > 0 && shown.length === 0 && <p className="dashed">{t(filter === 'near' ? 'noneNear' : 'noneHere')}</p>}
    {shown?.map(s => <SpotCard key={s.spotId} s={s} loc={loc} />)}
    <Card><h2>{t('how')}</h2><ol className="bullets"><li>{t('how1')}</li><li>{t('how2')}</li><li>{t('how3')}</li></ol><p>{t('safety')}</p></Card>
  </div>
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (navigator.language?.startsWith('hi') ? 'hi' : 'en'))
  const t = useMemo(() => makeT(lang), [lang])
  const [hashPage = '', id, action] = useHash(), page = ['report', 'spot', 'settings'].includes(hashPage) ? hashPage : ''
  const [spots, setSpots] = useState(), [error, setError] = useState(), [user, setUser] = useState(null), [me, setMe] = useState(null)
  const [loc, setLoc] = useState(), [focus, setFocus] = useState(), [low, setLow] = useState(), [filter, setFilterState] = useState('all')

  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('lang', lang) }, [lang])
  useEffect(() => { window.scrollTo(0, 0); document.querySelector('main')?.scrollTo(0, 0) }, [page, id])

  const loadSpots = useCallback(() => call('/spots').then(s => { setSpots(sortSpots(s.map(steadySpot))); setError() }, setError), [])
  const loadMe = useCallback(() => (user ? call('/volunteer', { auth: true }).then(setMe, setError) : setMe(null)), [user])
  const refresh = useCallback(() => Promise.all([loadSpots(), loadMe()]), [loadSpots, loadMe])

  useEffect(() => {
    const check = () => getCurrentUser().then(setUser, () => setUser(null))
    check()
    return Hub.listen('auth', ({ payload }) => { if (['signedIn', 'signedOut', 'tokenRefresh_failure'].includes(payload.event)) check() })
  }, [])
  useEffect(() => { loadMe() }, [loadMe])
  useEffect(() => {
    loadSpots()
    const timer = setInterval(() => { if (!document.hidden) loadSpots() }, 30000)
    return () => clearInterval(timer)
  }, [loadSpots])
  // Use the location only if they've already allowed it; never ask on arrival
  useEffect(() => { navigator.permissions?.query({ name: 'geolocation' }).then(p => p.state === 'granted' && here().then(setLoc, () => {}), () => {}) }, [])
  const weatherAt = loc ?? (me?.lat != null ? me : null), wLat = weatherAt?.lat.toFixed(1), wLon = weatherAt?.lon.toFixed(1)
  useEffect(() => { if (wLat) tonightLow({ lat: +wLat, lon: +wLon }).then(setLow, () => {}) }, [wLat, wLon])

  const setFilter = k => {
    if (k !== 'near') return setFilterState(k)
    here().then(p => { setLoc(p); setFocus(p); setFilterState('near') }, () => setError(new Error(t('noLocation'))))
  }
  const active = page === 'spot' ? spots?.find(s => s.spotId === id) : undefined
  const mine = !!active && active.status === 'CLAIMED' && !!me?.claims.includes(id)
  return <LangContext.Provider value={t}>
    <div className={`app ${page ? 'inner' : 'home'}`}>
      {page ? <header className="bar">{page !== 'settings' && <a className="round" href="#/" aria-label={t('back')}><Icon name="back" /></a>}
        <h1>{t(page === 'spot' && mine ? 'going' : page)}</h1>
        {mine && <span className="chip"><b>{t.timeLeft(active.claimExpiresAt)}</b>{t('leftWord')}</span>}</header>
        : <header className="hero"><div className="brandline"><span><img src="/icon.svg" alt="" width="26" height="26" />{t('brand')}</span>
            <button lang={lang === 'en' ? 'hi' : 'en'} onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{lang === 'en' ? 'हिंदी' : 'English'}</button></div>
          <div className="row between"><div><h1>{t('brr')}</h1><p>{spots ? t('needHelp', spots.filter(needsHelp).length) : t('loading')}</p></div>
            {low != null && <span className="chip"><b>{low}°C</b>{t('tonight')}</span>}</div></header>}
      <section className="card map-area" aria-label={t('map')}><span className="tag corner left dark">{t('nearYou')}</span>
        <SpotMap spots={spots} active={active} me={focus} you={loc} onOpen={s => { location.hash = `#/spot/${s.spotId}` }} />
        <div className="legend">{['URGENT', 'OPEN', 'CLAIMED', 'DONE'].map(k => <span key={k} className={k}>{t(k)}</span>)}</div></section>
      <main>
        {page === 'report' ? <Report onSent={loadSpots} />
          : page === 'settings' ? <Settings user={user} me={me} spots={spots} refresh={refresh} lang={lang} setLang={setLang} />
          : page === 'spot' ? (active ? <Spot key={id} spot={active} user={user} mine={mine} loc={loc} go={action === 'go'} refresh={refresh} />
            : <p className="dashed">{error ? t.error(error) : t(spots ? 'missing' : 'loading')}</p>)
          : <Home spots={spots} error={error} loc={loc} filter={filter} setFilter={setFilter} />}
      </main>
      {(page === '' || page === 'settings') && <nav><a href="#/" aria-current={page ? undefined : 'page'}><Icon name="map" />{t('map')}</a>
        <a className="shoot" href="#/report"><Icon name="camera" />{t('reportTab')}</a>
        <a href="#/settings" aria-current={page ? 'page' : undefined}><Icon name="settings" />{t('settings')}</a></nav>}
    </div>
  </LangContext.Provider>
}
