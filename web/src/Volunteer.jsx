import { Suspense, lazy, useEffect, useState } from 'react'
import { signOut } from 'aws-amplify/auth'
import { call, here } from './api.js'
import { PlacePicker } from './Maps.jsx'
import { useT } from './i18n.js'

const Login = lazy(() => import('./Login.jsx'))

export default function Volunteer({ user, me, spots, refresh }) {
  const t = useT()
  const [place, setPlace] = useState(), [alerts, setAlerts] = useState(false), [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(), [error, setError] = useState()
  useEffect(() => {
    if (!me || loaded) return
    setLoaded(true); setAlerts(me.alerts)
    if (me.lat != null) setPlace({ lat: me.lat, lon: me.lon })
  }, [me, loaded])

  if (!user) return <div className="stack"><h1>{t('vTitle')}</h1><p>{t('vIntro')}</p>
    <Suspense fallback={<p className="hint">…</p>}><Login /></Suspense></div>

  const save = async e => {
    e.preventDefault(); setBusy(true); setError(); setMessage()
    try { await call('/volunteer', { method: 'POST', auth: true, body: { ...place, alerts } }); setMessage(alerts ? 'savedMail' : 'saved'); await refresh() }
    catch (err) { setError(err) }
    setBusy(false)
  }
  const helping = spots?.filter(s => me?.claims.includes(s.spotId)) ?? []
  return <form className="stack" onSubmit={save}>
    <h1>{t('vTitle')}</h1>
    {helping.length > 0 && <section><h2>{t('myClaims')}</h2>
      {helping.map(s => <a className="btn quiet" key={s.spotId} href={`#/spot/${s.spotId}`}>{s.note || t('animals', s.animals)}</a>)}</section>}
    <p>{t('vIntro')}</p>
    <h2>{t('vPlace')}</h2>
    <p className="hint">{t('pickPlace')}</p>
    <PlacePicker value={place} onChange={setPlace} />
    <button type="button" className="btn quiet" onClick={() => here().then(setPlace, () => setError(new Error(t('noLocation'))))}>{t('useHere')}</button>
    <label className="check"><input type="checkbox" checked={alerts} onChange={e => setAlerts(e.target.checked)} />{t('vAlerts')}</label>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {message && <p className="notice" role="status">{t(message)}</p>}
    <button className="btn primary" disabled={busy || !place}>{t(busy ? 'saving' : 'save')}</button>
    <button type="button" className="btn text" onClick={() => signOut()}>{t('logout')}</button>
  </form>
}
