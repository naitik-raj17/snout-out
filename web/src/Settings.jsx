import { Suspense, lazy, useEffect, useState } from 'react'
import { signOut } from 'aws-amplify/auth'
import { call } from './api.js'
import { useT } from './i18n.js'
import { Card, Icon, useAddress } from './ui.jsx'
import { GetApp } from './GetApp.jsx'

const PlacePicker = lazy(() => import('./Maps.jsx').then(m => ({ default: m.PlacePicker })))
const Login = lazy(() => import('./Login.jsx'))

function Account({ me, spots, gps, refresh }) {
  const t = useT()
  const [place, setPlace] = useState(), [alerts, setAlerts] = useState(false), [loaded, setLoaded] = useState(false)
  const [picking, setPicking] = useState(false), [changed, setChanged] = useState(false), address = useAddress(place)
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(), [error, setError] = useState()
  useEffect(() => {
    if (!me || loaded) return
    setLoaded(true); setAlerts(me.alerts)
    if (me.lat != null) setPlace({ lat: me.lat, lon: me.lon }); else setPicking(true)
  }, [me, loaded])
  const save = async e => {
    e.preventDefault(); setBusy(true); setError(); setMessage()
    try { await call('/volunteer', { method: 'POST', auth: true, body: { ...place, alerts } }); setMessage(alerts ? 'savedMail' : 'saved'); setPicking(false); setChanged(false); await refresh() }
    catch (err) { setError(err) }
    setBusy(false)
  }
  const helping = spots?.filter(s => me?.claims.includes(s.spotId)) ?? []
  return <form className="stack" onSubmit={save}>
    {helping.length > 0 && <Card tag={t('CLAIMED')} kind="CLAIMED"><h2>{t('myClaims')}</h2>
      {helping.map(s => <a className="btn" key={s.spotId} href={`#/spot/${s.spotId}`}>{s.note || t('animals', s.animals)}</a>)}</Card>}
    <Card><h2>{t('alerts')}</h2>
      <label className="switch"><span><b>{t('coldEmail')}</b><small>{t('coldEmailSub')}</small></span>
        <input type="checkbox" role="switch" checked={alerts} onChange={e => { setAlerts(e.target.checked); setChanged(true) }} /></label></Card>
    <Card><h2>{t('area')}</h2>
      {!picking && <div className="area"><Icon name="pin" /><span><b>{address || t('pinned')}</b><small>{t('areaSub')}</small></span><button type="button" className="link" onClick={() => setPicking(true)}>{t('change')}</button></div>}
      {loaded && picking && <Suspense fallback={<div className="map-box" />}><PlacePicker value={place} onChange={p => { setPlace(p); setChanged(true) }} loc={gps.loc} locStatus={gps.status} onLocate={gps.start} minZoom={12} /></Suspense>}</Card>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {message && <p className="dashed" role="status">{t(message)}</p>}
    {changed && <button className="btn dark" disabled={busy || !place}>{t(busy ? 'saving' : 'save')}</button>}
  </form>
}

export default function Settings({ user, me, spots, gps, refresh, lang, setLang }) {
  const t = useT()
  return <div className="stack">
    <Card><h2>{t('language')}</h2><div className="segment">
      {[['en', 'English'], ['hi', 'हिंदी']].map(([k, label]) => <button key={k} lang={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{label}</button>)}</div></Card>
    {user && <Account me={me} spots={spots} gps={gps} refresh={refresh} />}
    <Card tag={t('readMe')} kind="URGENT"><h2>{t('safeTitle')}</h2><ul className="bullets">{['safe1', 'safe2', 'safe3', 'safe4'].map(k => <li key={k}>{t(k)}</li>)}</ul></Card>
    <GetApp />
    {user ? <button className="link" onClick={() => signOut()}>{t('logout')}</button>
      : <><h2 className="title center">{t('join')}</h2><Suspense fallback={<p>…</p>}><Login /></Suspense></>}
  </div>
}
