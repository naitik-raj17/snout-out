import { Suspense, lazy, useEffect, useState } from 'react'
import { call, deviceId, uploadPhoto } from './api.js'
import { kindOf, metresBetween, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'
import { Card, Icon } from './ui.jsx'

const Login = lazy(() => import('./Login.jsx'))

function Compare({ spot }) {
  const t = useT(), [at, setAt] = useState(50)
  return <Card tag={t('DONE')} kind="DONE" className="photo-card">
    <div className="compare" style={{ '--at': `${at}%` }}>
      <img src={spot.afterUrl} alt={t('after')} /><img src={spot.photoUrl} alt={t('before')} className="top" />
      <span className="tag CLAIMED l">{t('before')} {t.time(spot.reportedAt)}</span><span className="tag r">{t('after')} {t.time(spot.doneAt)}</span>
      <span className="handle" aria-hidden="true">↔</span>
      <input type="range" min="0" max="100" value={at} aria-label={t('slider')} onChange={e => setAt(+e.target.value)} />
    </div>
    <b className="center">{t('slider')}</b>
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
  const t = useT()
  const [busy, setBusy] = useState(), [error, setError] = useState(), [vote, setVote] = useState(), [wants, setWants] = useState(go), [did, setDid] = useState(false)
  const run = async (name, work) => {
    setBusy(name); setError()
    try { await work() } catch (e) { setError(e) }
    await refresh(); setBusy()
  }
  const post = (action, body, auth) => call(`/spots/${spot.spotId}/${action}`, { method: 'POST', body, auth })
  const claim = () => run('claim', () => post('claim', {}, true))

  // "I'm going!" on the list opens .../go. Drop it from the address so a reload doesn't claim again.
  useEffect(() => { if (go) history.replaceState(null, '', `#/spot/${spot.spotId}`) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // They tapped "I'm going!" and then logged in: finish what they started
  useEffect(() => { if (wants && user) { setWants(false); if (spot.status === 'OPEN') claim() } }, [wants, user]) // eslint-disable-line react-hooks/exhaustive-deps

  const kind = kindOf(spot), open = spot.status === 'OPEN', done = spot.status === 'DONE'
  const close = e => {
    const file = e.target.files[0]
    if (file) run('done', async () => { await post('done', { afterPhotoKey: await uploadPhoto(file) }, true); setDid(true); window.scrollTo(0, 0) })
  }
  const seen = here => run('seen', async () => { await post('seen', { here, device: deviceId() }); setVote(here ? 'votedYes' : 'votedNo') })
  if (open && wants && !user) return <Suspense fallback={<p>…</p>}><Login /></Suspense>

  return <div className="stack">
    {done && did && <div><h2 className="big">{t('did')}</h2><p>{t('didSub', spot.animals)}</p></div>}
    {done && spot.afterUrl ? <Compare spot={spot} />
      : <Card tag={t(kind)} kind={kind} className="photo-card"><img src={spot.photoUrl} alt={t('photoOf')} /></Card>}
    <div><h2 className="title">{spot.note || t('animals', spot.animals)}</h2>
      <ul className="chips">{spot.note && <li>{t('animals', spot.animals)}</li>}{loc && !done && <li>{t('km', metresBetween(loc, spot))}</li>}
        <li>{done ? t('closed', t.ago(spot.doneAt)) : t('seen', t.ago(spot.lastSeenAt ?? spot.reportedAt))}</li><li>{t('reports', spot.reports)}</li></ul></div>
    {error && <p className="error" role="alert">{t.error(error)}</p>}

    {open && <div className="stack tight"><button className="btn dark" disabled={!!busy} onClick={() => (user ? claim() : setWants(true))}>{t(busy === 'claim' ? 'helping' : 'help')}</button>
      <p className="center small-text">{t('helpHint')}</p></div>}
    {spot.status === 'CLAIMED' && !mine && <p className="dashed">{t('theirs', t.time(spot.claimExpiresAt))}</p>}
    {!done && <a className="btn" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}><Icon name="pin" />{t('directions')}</a>}

    {mine && <><Kit id={spot.spotId} />
      <label className={`btn pink ${busy ? 'off' : ''}`}><input type="file" accept="image/*" capture="environment" onChange={close} disabled={!!busy} />
        <Icon name="camera" />{t(busy === 'done' ? 'closing' : 'done')}</label>
      <button className="link" disabled={!!busy} onClick={() => run('release', () => post('release', {}, true))}>{t(busy === 'release' ? 'releasing' : 'cantGo')}</button></>}

    {!done && !mine && <Card><h2>{t('still')}</h2>
      {vote ? <p role="status">{t(vote)}</p> : <div className="pair">
        <button className="btn yellow" disabled={!!busy} onClick={() => seen(true)}><Icon name="check" />{t('stillYes')}</button>
        <button className="btn" disabled={!!busy} onClick={() => seen(false)}>{t('stillNo')}</button></div>}
    </Card>}
    <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer"><Icon name="share" />{t(done ? 'glow' : 'share')}</a>
    {done ? <a className="btn dark" href="#/"><Icon name="map" />{t('toMap')}</a> : <p className="center">{t('safety')}</p>}
  </div>
}
