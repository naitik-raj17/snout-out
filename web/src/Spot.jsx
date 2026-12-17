import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { call, deviceId, uploadPhoto } from './api.js'
import { kindOf, metresBetween, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'
import { Card, Icon, useAddress } from './ui.jsx'

const Login = lazy(() => import('./Login.jsx'))

function Compare({ spot }) {
  const t = useT(), [at, setAt] = useState(50), slide = e => setAt(+e.target.value)
  return <Card tag={t('DONE')} kind="DONE" className="photo-card">
    <div className="compare" style={{ '--at': `${at}%` }}>
      <img src={spot.afterUrl} alt={t('after')} /><img src={spot.photoUrl} alt={t('before')} className="top" />
      <span className="tag CLAIMED l">{t('before')} {t.time(spot.reportedAt)}</span><span className="tag r">{t('after')} {t.time(spot.doneAt)}</span>
      <span className="handle" aria-hidden="true">↔</span>
      <input type="range" min="0" max="100" value={at} aria-hidden="true" tabIndex={-1} onChange={slide} />
    </div>
    <label className="slider">{t('slider')}<input type="range" min="0" max="100" value={at} onChange={slide} /></label>
  </Card>
}

function Kit({ id }) {
  const t = useT(), key = `kit:${id}`
  const [got, setGot] = useState(() => JSON.parse(localStorage.getItem(key) || '[]'))
  const toggle = k => {
    const next = got.includes(k) ? got.filter(x => x !== k) : [...got, k]
    setGot(next); localStorage.setItem(key, JSON.stringify(next))
  }
  return <Card tag={t('checklist')} tagLeft><h2>{t('kit')}</h2>
    {['kit1', 'kit2', 'kit3', 'kit4', 'kit5'].map(k => <label className="check" key={k}>
      <input type="checkbox" checked={got.includes(k)} onChange={() => toggle(k)} /><span><b>{t(k)}</b><small>{t(k + 'b')}</small></span></label>)}
  </Card>
}

export default function Spot({ spot, user, mine, loc, go, refresh }) {
  const t = useT(), address = useAddress(spot), tried = useRef(false)
  const [busy, setBusy] = useState(), [error, setError] = useState(), [vote, setVote] = useState(), [did, setDid] = useState(false)
  const run = async (name, work) => {
    setBusy(name); setError()
    try { await work() } catch (e) { setError(e) }
    await refresh(); setBusy()
  }
  const post = (action, body, auth) => call(`/spots/${spot.spotId}/${action}`, { method: 'POST', body, auth })
  const open = spot.status === 'OPEN', done = spot.status === 'DONE', kind = kindOf(spot)
  const claim = () => { if (user) run('claim', () => post('claim', {}, true)); else location.hash = `#/spot/${spot.spotId}/go` }

  // ".../go" means they tapped "Scout's on it!": claim once, after logging in if needed, then tidy the address so a reload doesn't repeat it
  useEffect(() => {
    if (!go || !user || tried.current) return
    tried.current = true
    history.replaceState(null, '', `#/spot/${spot.spotId}`)
    if (open) claim()
  }, [go, user]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = e => {
    const file = e.target.files[0]
    if (file) run('done', async () => { await post('done', { afterPhotoKey: await uploadPhoto(file) }, true); setDid(true); window.scrollTo(0, 0) })
  }
  const seen = here => run('seen', async () => { await post('seen', { here, device: deviceId() }); setVote(here ? 'votedYes' : 'votedNo') })
  if (open && go && !user) return <Suspense fallback={<p>…</p>}><Login /></Suspense>

  const name = spot.note || t('animals', spot.animals), away = loc && t('km', metresBetween(loc, spot))
  const problem = error && <p className="error" role="alert">{t.error(error)}</p>
  const directions = <a className="btn small" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}><Icon name="pin" />{t('directions')}</a>

  if (mine) return <div className="stack">
    <Card tag={t('youGoing')} kind="CLAIMED" className="spot-card"><div className="spot-row"><img className="URGENT" src={spot.photoUrl} alt={t('photoOf')} />
      <div><h2>{name}</h2><small>{[address, away].filter(Boolean).join(' · ')}</small></div></div>{directions}</Card>
    <Kit id={spot.spotId} />
    {problem}
    <div className="stack tight"><label className={`btn pink ${busy ? 'off' : ''}`}><input type="file" accept="image/*" capture="environment" onChange={close} disabled={!!busy} />
      <Icon name="camera" />{t(busy === 'done' ? 'closing' : 'done')}</label><p className="center small-text">{t('doneHint')}</p>
      <button className="link" disabled={!!busy} onClick={() => run('release', () => post('release', {}, true))}>{t(busy === 'release' ? 'releasing' : 'cantGo')}</button></div>
  </div>

  if (done) return <div className="stack finished">
    <div><h1 className="big">{t(did ? 'did' : 'DONE')}</h1><p>{t(did ? 'didSub' : 'warmSub', spot.animals)}</p></div>
    {spot.afterUrl ? <Compare spot={spot} /> : <Card tag={t(kind)} kind={kind} className="photo-card"><img src={spot.photoUrl} alt={t('photoOf')} /></Card>}
    <p className="dashed">{name} · {t('closed', t.ago(spot.doneAt))}</p>
    <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer"><Icon name="share" />{t('share')}</a>
    <a className="btn dark" href="#/"><Icon name="map" />{t('toMap')}</a>
  </div>

  return <div className="stack">
    <Card tag={t(kind)} kind={kind} className="photo-card"><img src={spot.photoUrl} alt={t('photoOf')} /></Card>
    <div><h2 className="title">{name}</h2>
      <ul className="chips">{away && <li>{away}</li>}<li>{t.ago(spot.reportedAt)}</li>{spot.note && <li>{t('animals', spot.animals)}</li>}<li>{t('reports', spot.reports)}</li></ul></div>
    <section className="place"><Icon name="pin" /><span><b>{address || t('pinned')}</b></span>
      <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}>{t('directions')}</a></section>
    <Card><div><h2>{t('still')}</h2><small>{t('seen', t.ago(spot.lastSeenAt ?? spot.reportedAt))}</small></div>
      {vote ? <p role="status">{t(vote)}</p> : <div className="pair">
        <button className="btn yellow small" disabled={!!busy} onClick={() => seen(true)}><Icon name="check" />{t('stillYes')}</button>
        <button className="btn small" disabled={!!busy} onClick={() => seen(false)}>{t('stillNo')}</button></div>}</Card>
    {problem}
    {open ? <div className="stack tight"><button className="btn dark" disabled={!!busy} onClick={claim}>{t(busy === 'claim' ? 'helping' : 'help')}</button>
      <p className="center small-text">{t('helpHint')}</p></div> : <p className="dashed">{t('theirs', t.time(spot.claimExpiresAt))}</p>}
    <p className="center small-text">{t('safety')}</p>
  </div>
}
