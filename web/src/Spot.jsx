import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { call, deviceId, uploadPhoto } from './api.js'
import { kindOf, metresBetween, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'
import { Contact, Photo, Steps } from './parts.jsx'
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

// Injured animal: who to call, send the case, and follow it
function Rescue({ spot, user, refresh }) {
  const t = useT(), r = spot.rescue, [busy, setBusy] = useState(false), [error, setError] = useState(), [message, setMessage] = useState()
  const send = async () => {
    setBusy(true); setError()
    try { setMessage(await call(`/spots/${spot.spotId}/handoff`, { method: 'POST', auth: true, body: {} })) } catch (e) { setError(e) }
    await refresh(); setBusy(false)
  }
  return <Card tag={t('INJURED')} kind="INJURED" className="hurt"><h2>{t('mayBeHurt')}</h2><p>{t(spot.injuryReason === 'ai' ? 'hurtAi' : 'hurtReporter')} {t('notVet')}</p>
    {r?.status && <><b>{t('rescueHas', r.name)}</b><Steps status={r.status} /></>}
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {message ? <Contact demo={message.demo} href={message.whatsapp} className="btn whatsapp" icon="share">{t('openWhatsapp')}</Contact>
      : r && !r.status && (user ? <button className="btn pink" disabled={busy} onClick={send}>{t('sendTo', r.name)}</button> : <a className="btn dark small" href="#/settings">{t('loginToSend')}</a>)}
    {r ? <Contact demo={spot.demo} href={`tel:${r.phone}`} className="btn small" icon="call">{t('callRescue')}</Contact> : <p><b>{t('noRescue')}</b></p>}</Card>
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
    if (file) run('done', async () => { const kit = JSON.parse(localStorage.getItem(`kit:${spot.spotId}`) || '[]'); const r = await post('done', { afterPhotoKey: await uploadPhoto(file), box: kit.includes('kit2') }, true); setDid(r.earned ?? {}); window.scrollTo(0, 0) })
  }
  const seen = here => run('seen', async () => { await post('seen', { here, device: deviceId() }); setVote(here ? 'votedYes' : 'votedNo') })
  if (open && go && !user) return <Suspense fallback={<p>…</p>}><Login /></Suspense>

  const name = spot.note || t('animals', spot.animals), away = loc && t('km', metresBetween(loc, spot))
  const problem = error && <p className="error" role="alert">{t.error(error)}</p>
  const directions = <a className="btn small" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}><Icon name="pin" />{t('directions')}</a>

  if (mine) return <div className="stack">
    <Card tag={t('youGoing')} kind="CLAIMED" className="spot-card"><div className="spot-row"><Photo small className="URGENT" spot={spot} />
      <div><h2>{name}</h2><small>{[address, away].filter(Boolean).join(' · ')}</small></div></div>{directions}</Card>
    {spot.injured && <Rescue spot={spot} user={user} refresh={refresh} />}
    <Kit id={spot.spotId} />
    {problem}
    <div className="stack tight"><label className={`btn pink ${busy ? 'off' : ''}`}><input type="file" accept="image/*" capture="environment" onChange={close} disabled={!!busy} />
      <Icon name="camera" />{t(busy === 'done' ? 'closing' : 'done')}</label><p className="center small-text">{t('doneHint')}</p>
      <button className="link" disabled={!!busy} onClick={() => run('release', () => post('release', {}, true))}>{t(busy === 'release' ? 'releasing' : 'cantGo')}</button></div>
  </div>

  if (done) return <div className="stack finished">
    <div><h1 className="big">{t(did ? 'did' : 'DONE')}</h1><p>{t(did ? 'didSub' : 'warmSub', spot.animals)}</p></div>
    {spot.afterUrl && spot.photoUrl ? <Compare spot={spot} /> : <Card tag={t(kind)} kind={kind} className="photo-card"><Photo spot={spot} src={spot.afterUrl ?? spot.photoUrl} /></Card>}
    {did.boops && <div className="tiles two"><div><b>+{did.boops}</b>{t('boopsWord')}</div><div><b>{did.badges.length}</b>{t('newBadges')}</div></div>}
    {did.badges?.length > 0 && <p className="dashed">{t('newBadge')} <b>{did.badges.map(b => t('b_' + b)).join(', ')}</b>. <a href="#/quests">{t('seeQuests')}</a></p>}
    <p className="dashed">{name} · {t('closed', t.ago(spot.doneAt))}</p>
    <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer"><Icon name="share" />{t('share')}</a>
    <a className="btn dark" href="#/"><Icon name="map" />{t('toMap')}</a>
  </div>

  return <div className="stack">
    <Card tag={t(kind)} kind={kind} className="photo-card">{spot.injured && <span className="tag corner left INJURED">{t('INJURED')}</span>}<Photo spot={spot} /></Card>
    <div><h2 className="title">{name}</h2>
      <ul className="chips">{away && <li>{away}</li>}<li>{t.ago(spot.reportedAt)}</li>{spot.note && <li>{t('animals', spot.animals)}</li>}<li>{t('reports', spot.reports)}</li></ul></div>
    <section className="place"><Icon name="pin" /><span><b>{address || t('pinned')}</b></span>
      <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}>{t('directions')}</a></section>
    {spot.injured && <Rescue spot={spot} user={user} refresh={refresh} />}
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
