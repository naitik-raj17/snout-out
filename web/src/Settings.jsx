import { Suspense, lazy, useEffect, useState } from 'react'
import { signOut } from 'aws-amplify/auth'
import { call, here } from './api.js'
import { PlacePicker } from './Maps.jsx'
import { useT } from './i18n.js'
import { Card, Icon } from './ui.jsx'

const Login = lazy(() => import('./Login.jsx'))

function Account({ me, spots, refresh }) {
  const t = useT()
  const [place, setPlace] = useState(), [alerts, setAlerts] = useState(false), [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(), [error, setError] = useState()
  useEffect(() => {
    if (!me || loaded) return
    setLoaded(true); setAlerts(me.alerts)
    if (me.lat != null) setPlace({ lat: me.lat, lon: me.lon })
  }, [me, loaded])
  const save = async e => {
    e.preventDefault(); setBusy(true); setError(); setMessage()
    try { await call('/volunteer', { method: 'POST', auth: true, body: { ...place, alerts } }); setMessage(alerts ? 'savedMail' : 'saved'); await refresh() }
    catch (err) { setError(err) }
    setBusy(false)
  }
  const helping = spots?.filter(s => me?.claims.includes(s.spotId)) ?? []
  return <form className="stack" onSubmit={save}>
    {helping.length > 0 && <Card tag={t('CLAIMED')} kind="CLAIMED"><h2>{t('myClaims')}</h2>
      {helping.map(s => <a className="btn" key={s.spotId} href={`#/spot/${s.spotId}`}>{s.note || t('animals', s.animals)}</a>)}</Card>}
    <Card><h2>{t('alerts')}</h2>
      <label className="switch"><span><b>{t('coldEmail')}</b><small>{t('coldEmailSub')}</small></span>
        <input type="checkbox" role="switch" checked={alerts} onChange={e => setAlerts(e.target.checked)} /></label></Card>
    <Card><h2>{t('area')}</h2><p>{t('areaSub')} {t('pickPlace')}</p>
      <PlacePicker value={place} onChange={setPlace} />
      <button type="button" className="btn" onClick={() => here().then(setPlace, () => setError(new Error(t('noLocation'))))}><Icon name="pin" />{t('useHere')}</button></Card>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {message && <p className="dashed" role="status">{t(message)}</p>}
    <button className="btn dark" disabled={busy || !place}>{t(busy ? 'saving' : 'save')}</button>
  </form>
}

export default function Settings({ user, me, spots, refresh, lang, setLang }) {
  const t = useT()
  return <div className="stack">
    <Card><h2>{t('language')}</h2><div className="segment">
      {[['en', 'English'], ['hi', 'हिंदी']].map(([k, label]) => <button key={k} lang={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{label}</button>)}</div></Card>
    {user && <Account me={me} spots={spots} refresh={refresh} />}
    <Card tag={t('readMe')} kind="URGENT"><h2>{t('safeTitle')}</h2><ul className="bullets">{['safe1', 'safe2', 'safe3', 'safe4'].map(k => <li key={k}>{t(k)}</li>)}</ul></Card>
    {user ? <button className="link" onClick={() => signOut()}>{t('logout')}</button>
      : <><h2 className="title center">{t('join')}</h2><Suspense fallback={<p>…</p>}><Login /></Suspense></>}
  </div>
}
