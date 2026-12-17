import { Suspense, lazy, useEffect, useState } from 'react'
import { call, deviceId, uploadPhoto } from './api.js'
import { kindOf, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'

const Login = lazy(() => import('./Login.jsx'))

function Compare({ before, after }) {
  const t = useT(), [at, setAt] = useState(50)
  return <div className="compare" style={{ '--at': `${at}%` }}>
    <img src={after} alt={t('after')} /><img src={before} alt={t('before')} className="top" />
    <span className="tag left">{t('before')}</span><span className="tag right">{t('after')}</span>
    <span className="handle" aria-hidden="true" />
    <input type="range" min="0" max="100" value={at} aria-label={t('slider')} onChange={e => setAt(+e.target.value)} />
  </div>
}

function Kit({ id }) {
  const t = useT(), key = `kit:${id}`
  const [got, setGot] = useState(() => JSON.parse(localStorage.getItem(key) || '[]'))
  const toggle = k => {
    const next = got.includes(k) ? got.filter(x => x !== k) : [...got, k]
    setGot(next); localStorage.setItem(key, JSON.stringify(next))
  }
  return <fieldset className="kit"><legend>{t('kit')}</legend>
    {['kit1', 'kit2', 'kit3', 'kit4'].map(k => <label className="check" key={k}>
      <input type="checkbox" checked={got.includes(k)} onChange={() => toggle(k)} />{t(k)}</label>)}
  </fieldset>
}

export default function Spot({ spot, user, mine, refresh }) {
  const t = useT()
  const [busy, setBusy] = useState(), [error, setError] = useState(), [vote, setVote] = useState(), [wants, setWants] = useState(false)
  const run = async (name, work) => {
    setBusy(name); setError()
    try { await work() } catch (e) { setError(e) }
    await refresh(); setBusy()
  }
  const post = (action, body, auth) => call(`/spots/${spot.spotId}/${action}`, { method: 'POST', body, auth })
  const claim = () => run('claim', () => post('claim', {}, true))

  // They tapped "I'll help" and then logged in: finish what they started
  useEffect(() => { if (wants && user) { setWants(false); claim() } }, [wants, user]) // eslint-disable-line react-hooks/exhaustive-deps

  const kind = kindOf(spot), open = spot.status === 'OPEN', done = spot.status === 'DONE'
  const close = e => {
    const file = e.target.files[0]
    if (file) run('done', async () => post('done', { afterPhotoKey: await uploadPhoto(file) }, true))
  }
  const seen = here => run('seen', async () => { await post('seen', { here, device: deviceId() }); setVote(here ? 'votedYes' : 'votedNo') })

  return <div className="stack">
    {done && spot.afterUrl ? <Compare before={spot.photoUrl} after={spot.afterUrl} />
      : <img className="photo" src={spot.photoUrl} alt={t('photoOf')} />}
    <div>
      <span className={`badge ${kind}`}>{t(kind)}</span>
      <h1>{spot.note || t('animals', spot.animals)}</h1>
      <p className="hint">{[spot.note && t('animals', spot.animals), t('reports', spot.reports),
        done ? t('closed', t.ago(spot.doneAt)) : t('seen', t.ago(spot.lastSeenAt ?? spot.reportedAt))].filter(Boolean).join(' · ')}</p>
    </div>
    {error && <p className="error" role="alert">{t.error(error)}</p>}

    {open && !(wants && !user) && <button className="btn primary" disabled={!!busy} onClick={() => (user ? claim() : setWants(true))}>
      {t(busy === 'claim' ? 'helping' : 'help')}</button>}
    {open && wants && !user && <><p>{t('loginHelp')}</p><Suspense fallback={<p className="hint">…</p>}><Login /></Suspense></>}

    {spot.status === 'CLAIMED' && <p className="notice">{t(mine ? 'yours' : 'theirs', t.time(spot.claimExpiresAt))}</p>}
    {mine && <><Kit id={spot.spotId} />
      <label className={`btn primary ${busy ? 'off' : ''}`}><input type="file" accept="image/*" capture="environment" onChange={close} disabled={!!busy} />
        {t(busy === 'done' ? 'closing' : 'done')}</label></>}
    {!done && <p className="safety">{t('safety')}</p>}

    <div className="pair">
      <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer">{t('share')}</a>
      {!done && <a className="btn quiet" target="_blank" rel="noreferrer"
        href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}>{t('directions')}</a>}
    </div>

    {!done && !mine && <section className="still"><h2>{t('still')}</h2>
      {vote ? <p role="status">{t(vote)}</p> : <div className="pair">
        <button className="btn quiet" disabled={!!busy} onClick={() => seen(true)}>{t('stillYes')}</button>
        <button className="btn quiet" disabled={!!busy} onClick={() => seen(false)}>{t('stillNo')}</button></div>}
    </section>}
  </div>
}
