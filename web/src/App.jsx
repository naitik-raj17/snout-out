import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUser } from 'aws-amplify/auth'
import { Hub } from 'aws-amplify/utils'
import { call, steadySpot, tonightLow } from './api.js'
import Home, { Hero } from './Home.jsx'
import Report from './Report.jsx'
import Spot from './Spot.jsx'
import Settings from './Settings.jsx'
import { kindOf, sortSpots, whatsappUrl } from './spot.js'
import Quests from './Quests.jsx'
import Hotspots from './Hotspots.jsx'
import Case from './Case.jsx'
import { Blankets, Snoutfest } from './Community.jsx'
import { Toast } from './parts.jsx'
import { useLocation } from './useLocation.js'
import { LangContext, makeT } from './i18n.js'
import { Guard, Icon } from './ui.jsx'

const SpotMap = lazy(() => import('./Maps.jsx'))

const TABS = ['', 'quests', 'hotspots', 'settings'], PAGES = ['report', 'spot', 'settings', 'quests', 'hotspots', 'blankets', 'snoutfest', 'case']

const useHash = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/')
}
const useWide = () => {
  const [q] = useState(() => matchMedia('(min-width: 900px)')), [wide, setWide] = useState(q.matches)
  useEffect(() => { const on = () => setWide(q.matches); q.addEventListener('change', on); return () => q.removeEventListener('change', on) }, [q])
  return wide
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (navigator.language?.startsWith('hi') ? 'hi' : 'en'))
  const t = useMemo(() => makeT(lang), [lang]), wide = useWide(), realGps = useLocation()
  const [hashPage = '', id, action] = useHash(), page = PAGES.includes(hashPage) ? hashPage : ''
  const [spots, setSpots] = useState(), [error, setError] = useState(), [user, setUser] = useState(null), [me, setMe] = useState(null)
  const [low, setLow] = useState(), [filter, setFilter] = useState('all'), [recenter, setRecenter] = useState(0), [big, setBig] = useState(false), [asked, setAsked] = useState(0), [pageDemo, setPageDemo] = useState(false), [tour, setTour] = useState(() => sessionStorage.getItem('tour') === '1')

  // Demo view: browse as if you stood in the middle of the demo spots. Reports and settings always use your real location.
  const demoSpots = spots?.filter(s => s.demo) ?? [], mid = k => +(demoSpots.reduce((n, s) => n + s[k], 0) / demoSpots.length).toFixed(5)
  const touring = tour && demoSpots.length > 0, tLat = touring ? mid('lat') : null, tLon = touring ? mid('lon') : null
  const gps = useMemo(() => (touring ? { ...realGps, status: 'on', loc: { lat: tLat, lon: tLon, acc: 30 } } : realGps), [touring, tLat, tLon, realGps.status, realGps.loc]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('lang', lang) }, [lang])
  useEffect(() => { setBig(false); setPageDemo(false); window.scrollTo(0, 0); document.querySelector('main')?.scrollTo(0, 0) }, [page, id])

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
    const soon = () => { if (!document.hidden) loadSpots() }
    const timer = setInterval(soon, 30000)
    document.addEventListener('visibilitychange', soon) // back from the camera or another app
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', soon) }
  }, [loadSpots])
  const weatherAt = gps.loc ?? (me?.lat != null ? me : null), wLat = weatherAt?.lat.toFixed(1), wLon = weatherAt?.lon.toFixed(1)
  useEffect(() => { if (wLat) tonightLow({ lat: +wLat, lon: +wLon }).then(setLow, () => {}) }, [wLat, wLon])

  const active = page === 'spot' ? spots?.find(s => s.spotId === id) : undefined
  const mine = !!active && active.status === 'CLAIMED' && !!me?.claims.includes(id), joining = action === 'go' && !user && active?.status === 'OPEN'
  const title = page === 'spot' && joining ? 'join' : page === 'spot' && mine ? 'going' : page
  const onMap = useMemo(() => spots?.filter(s => filter !== 'urgent' || kindOf(s) === 'URGENT' || s.spotId === id), [spots, filter, id])
  const findMe = () => { sessionStorage.removeItem('noLoc'); setAsked(n => n + 1); if (gps.status !== 'on') gps.start() }
  const demo = ['', 'spot', 'settings'].includes(page) ? (page === 'spot' ? active?.demo : page === '' && demoSpots.length > 0) : pageDemo
  const toggleTour = () => { sessionStorage.setItem('tour', tour ? '0' : '1'); setTour(!tour); setFilter('all') }
  return <LangContext.Provider value={t}>
    <div className={`app ${page ? 'inner' : 'home'}`}>
      <div className="top">{demo && (page === '' ? <button className="demo-tag" aria-pressed={touring} onClick={toggleTour}><span className="tag dark">{t('demoData')}</span><u>{t(touring ? 'demoLeave' : 'demoVisit')}</u></button> : <span className="demo-tag"><span className="tag dark">{t('demoData')}</span></span>)}
      {page ? <header className={`bar ${page}`}>{!TABS.includes(page) && page !== 'case' && <a className="round" href={joining ? `#/spot/${id}` : '#/'} aria-label={t('back')}><Icon name="back" /></a>}
        <h1>{t(title)}</h1>
        {mine ? <span className="chip yellow"><b>{t.timeLeft(active.claimExpiresAt)}</b>{t('leftWord')}</span>
          : active && !joining && <a className="round" href={whatsappUrl(active, t)} target="_blank" rel="noreferrer" aria-label={t('share')}><Icon name="share" /></a>}</header>
        : <Hero spots={spots} loc={gps.loc} low={low} />}</div>
      <section className={`card map-area ${big && !wide ? 'big' : ''}`} aria-label={t('map')}><span className="tag corner left dark">{t(gps.loc ? 'nearYou' : 'map')}</span>
        <div className="map-frame"><Guard fallback={<p className="dashed">{t('mapBroken')}</p>}><Suspense fallback={null}>
          <SpotMap key={touring} spots={onMap} selected={active ? id : undefined} loc={gps.loc} recenter={recenter} still={!wide && !big} onTap={() => setBig(true)} onSelect={spotId => { location.hash = `#/spot/${spotId}` }} /></Suspense></Guard>
          {!wide && <button className="round grow" aria-label={t(big ? 'close' : 'bigMap')} onClick={() => setBig(!big)}><Icon name={big ? 'close' : 'grow'} /></button>}
          <button className="round locate" aria-label={t('useHere')} onClick={() => { findMe(); setRecenter(n => n + 1) }}><Icon name="locate" /></button></div>
        <div className="legend">{['URGENT', 'OPEN', 'CLAIMED', 'DONE'].map(k => <span key={k} className={k}>{t(k)}</span>)}<span className="YOU">{t('you')}</span></div></section>
      <main><Guard key={page + id} fallback={<p className="error" role="alert">{t.error(new Error('No connection. Check your internet and try again.'))}</p>}>
        {page === 'report' ? <Report gps={realGps} onSent={loadSpots} />
          : page === 'settings' ? <Settings user={user} me={me} spots={spots} gps={realGps} refresh={refresh} lang={lang} setLang={setLang} />
          : page === 'quests' ? <Quests user={user} me={me} refresh={refresh} onDemo={setPageDemo} />
          : page === 'hotspots' ? <Hotspots loc={gps.loc} onDemo={setPageDemo} />
          : page === 'blankets' ? <Blankets user={user} me={me} refresh={refresh} onDemo={setPageDemo} />
          : page === 'snoutfest' ? <Snoutfest user={user} me={me} refresh={refresh} onDemo={setPageDemo} />
          : page === 'case' ? <Case token={id ?? ''} onDemo={setPageDemo} />
          : page === 'spot' ? (active ? <Spot key={id} spot={active} user={user} mine={mine} loc={gps.loc} go={action === 'go'} refresh={refresh} />
            : <p className="dashed">{error ? t.error(error) : t(spots ? 'missing' : 'loading')}</p>)
          : <Home spots={spots} error={error} gps={gps} filter={filter} setFilter={setFilter} findMe={findMe} asked={asked} />}
      </Guard></main>
      {TABS.includes(page) && <nav>{[['', 'map', 'map'], ['quests', 'trophy', 'quests'], ['report'], ['hotspots', 'flame', 'hotspots'], ['settings', 'settings', 'settings']].map(([p, icon, label]) => p === 'report'
        ? <a key={p} className="shoot" href="#/report" aria-label={t('report')}><Icon name="camera" />{t('snap')}</a>
        : <a key={p} href={`#/${p}`} aria-current={page === p ? 'page' : undefined}><Icon name={icon} />{t(label)}</a>)}</nav>}
      <Toast />
    </div>
  </LangContext.Provider>
}
