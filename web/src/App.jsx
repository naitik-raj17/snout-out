import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUser } from 'aws-amplify/auth'
import { Hub } from 'aws-amplify/utils'
import { call, here, steadySpot } from './api.js'
import { SpotMap } from './Maps.jsx'
import Report from './Report.jsx'
import Spot from './Spot.jsx'
import Volunteer from './Volunteer.jsx'
import { kindOf, needsHelp, sortSpots } from './spot.js'
import { LangContext, makeT, useT } from './i18n.js'

const useHash = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/')
}

function Home({ spots, error, onNear }) {
  const t = useT()
  return <div className="stack">
    <div className="headline"><h1>{spots ? t('needHelp', spots.filter(needsHelp).length) : t('loading')}</h1>
      <button className="btn text" onClick={onNear}>{t('nearMe')}</button></div>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {spots?.length === 0 && <p>{t('empty')}</p>}
    <ul className="spots">{spots?.map(s => <li key={s.spotId}><a href={`#/spot/${s.spotId}`}>
      <img src={s.status === 'DONE' && s.afterUrl ? s.afterUrl : s.photoUrl} alt="" loading="lazy" />
      <span><span className={`badge ${kindOf(s)}`}>{t(kindOf(s))}</span><strong>{s.note || t('animals', s.animals)}</strong>
        <small>{s.status === 'DONE' ? t('closed', t.ago(s.doneAt)) : t('seen', t.ago(s.lastSeenAt ?? s.reportedAt))}</small></span>
    </a></li>)}</ul>
    <section className="how"><h2>{t('how')}</h2><ol><li>{t('how1')}</li><li>{t('how2')}</li><li>{t('how3')}</li></ol>
      <p className="safety">{t('safety')}</p></section>
  </div>
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (navigator.language?.startsWith('hi') ? 'hi' : 'en'))
  const t = useMemo(() => makeT(lang), [lang])
  const [page = '', id] = useHash()
  const [spots, setSpots] = useState(), [error, setError] = useState(), [user, setUser] = useState(null), [me, setMe] = useState(null), [near, setNear] = useState()

  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('lang', lang) }, [lang])
  useEffect(() => { window.scrollTo(0, 0) }, [page, id])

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

  const active = page === 'spot' ? spots?.find(s => s.spotId === id) : undefined
  const onNear = () => here().then(setNear, () => setError(new Error(t('noLocation'))))
  return <LangContext.Provider value={t}>
    <div className={`app ${page ? 'inner' : 'home'}`}>
      <header>
        <a className="brand" href="#/"><img src="/icon.svg" alt="" width="36" height="36" /><span><b lang={lang === 'hi' ? 'hi' : 'en'}>{lang === 'hi' ? 'गरम कोना' : 'Garam Kona'}</b><small>{t('tagline')}</small></span></a>
        <nav><button className="btn text" lang={lang === 'en' ? 'hi' : 'en'} onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{lang === 'en' ? 'हिंदी' : 'English'}</button>
          <a className="btn text" href="#/volunteer">{t('volunteer')}</a></nav>
      </header>
      <div className="map-area"><SpotMap spots={spots} active={active} me={near} onOpen={s => { location.hash = `#/spot/${s.spotId}` }} /></div>
      <main>
        {page && <a className="back" href="#/">← {t('back')}</a>}
        {page === 'report' ? <Report onSent={loadSpots} />
          : page === 'volunteer' ? <Volunteer user={user} me={me} spots={spots} refresh={refresh} />
          : page === 'spot' ? (active ? <Spot key={id} spot={active} user={user} mine={!!me?.claims.includes(id) && active.status === 'CLAIMED'} refresh={refresh} />
            : <p>{error ? t.error(error) : t(spots ? 'missing' : 'loading')}</p>)
          : <Home spots={spots} error={error} onNear={onNear} />}
      </main>
      {page !== 'report' && page !== 'volunteer' && page !== 'spot' && <div className="cta"><a className="btn primary" href="#/report">{t('report')}</a></div>}
    </div>
  </LangContext.Provider>
}
