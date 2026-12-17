import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { call, uploadPhoto } from './api.js'
import { shareText, spotUrl, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'
import { Card, Dog, Icon, useAddress } from './ui.jsx'

const PlacePicker = lazy(() => import('./Maps.jsx').then(m => ({ default: m.PlacePicker })))

function Reported({ spot }) {
  const t = useT(), [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard.writeText(spotUrl(spot)).then(() => setCopied(true), () => {})
  return <div className="stack finished" role="status">
    <div className="mascot"><Dog /><span className="tag DONE">{t('live')}</span></div>
    <div className="center"><h1 className="big">{t(spot.merged ? 'merged' : 'thanks')}</h1><p>{t(spot.merged ? 'mergedSub' : 'thanksSub')}</p></div>
    <Card tag={t('shareTag')}><b>{t('preview')}</b>
      <div className="bubble">{shareText(spot, t)}<a href={`#/spot/${spot.spotId}`}>{t('view')}</a></div>
      <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer"><Icon name="share" />{t('share')}</a>
      <div className="pair"><button className="btn small" onClick={copy}>{t(copied ? 'copied' : 'copy')}</button>
        {navigator.share && <button className="btn small" onClick={() => navigator.share({ text: shareText(spot, t), url: spotUrl(spot) }).catch(() => {})}>{t('more')}</button>}</div>
    </Card>
    {spot.injured && <Card tag={t('INJURED')} kind="INJURED" className="hurt"><p>{t('hurtNext')}</p><a className="btn small" href={`#/spot/${spot.spotId}`}><Icon name="call" />{t('findRescue')}</a></Card>}
    <p className="dashed">{t('found', spot.animals, spot.urgent)} {spot.facesHidden > 0 && t('faces', spot.facesHidden)}</p>
    <p className="center small-text">{t('safety')}</p>
    <a className="btn dark" href="#/"><Icon name="map" />{t('toMap')}</a>
  </div>
}

export default function Report({ gps, onSent }) {
  const t = useT()
  const [file, setFile] = useState(), [preview, setPreview] = useState()
  const [place, setPlace] = useState(), [picking, setPicking] = useState(false), opened = useRef(false), address = useAddress(place)
  const [note, setNote] = useState(''), [young, setYoung] = useState(false), [hurt, setHurt] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState(), [result, setResult] = useState()

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  // Ask as soon as they start a report, so GPS has settled by the time the photo is taken
  useEffect(() => { if (gps.status === 'ask') gps.start() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Use GPS until they open the map themselves. No GPS: open the map for them.
  useEffect(() => { if (gps.loc && !opened.current) setPlace({ lat: +gps.loc.lat.toFixed(6), lon: +gps.loc.lon.toFixed(6) }) }, [gps.loc])
  const openMap = () => { opened.current = true; setPicking(true) }
  useEffect(() => { if (!place && ['blocked', 'failed'].includes(gps.status)) openMap() }, [gps.status, place])

  const pick = e => { const f = e.target.files[0]; if (f) { setFile(f); setError() } }
  const send = async e => {
    e.preventDefault(); setBusy(true); setError()
    try {
      const photoKey = await uploadPhoto(file)
      setResult(await call('/reports', { method: 'POST', body: { photoKey, ...place, note: note.trim(), young, hurt } }))
      window.scrollTo(0, 0); onSent()
    } catch (err) { setError(err) }
    setBusy(false)
  }
  if (result) return <Reported spot={result} />

  const camera = <input type="file" accept="image/*" capture="environment" onChange={pick} disabled={busy} />
  return <form className="stack" onSubmit={send}>
    <ol className="steps">{[['snap', !!file], ['whereStep', !!file && !!place], ['sendStep', false]].map(([k, ok], i) => <li key={k} className={ok ? 'ok' : ''}><span>{i + 1}</span>{t(k)}</li>)}</ol>
    {!file ? <label className="btn camera">{camera}<Dog /><span className="row"><Icon name="camera" />{t('takePhoto')}</span></label>
      : <Card className="photo-card">{preview && <img src={preview} alt={t('photoOf')} />}
        <div className="row between"><b className="small-text">{t('takenAt', t.time(file.lastModified))}</b><label className="btn small retake">{camera}<Icon name="camera" />{t('retake')}</label></div></Card>}
    <p className="dashed">{t('photoHint')}</p>
    {file && <>
      {picking ? <Card tag={t('whereStep')} tagLeft><Suspense fallback={<div className="map-box" />}><PlacePicker value={place} onChange={setPlace} loc={gps.loc} locStatus={gps.status} onLocate={gps.start} /></Suspense></Card>
        : <section className="place" role="status"><Icon name="pin" /><span><b>{place ? address || t('pinned') : t('locating')}</b><small>{t('fromPhone')}</small></span>
          <button type="button" className="link" onClick={openMap}>{t('change')}</button></section>}
      <label className="field">{t('note')}<input value={note} maxLength={200} placeholder={t('notePh')} onChange={e => setNote(e.target.value)} /></label>
      <label className="check solo"><input type="checkbox" checked={young} onChange={e => setYoung(e.target.checked)} /><b>{t('young')}</b></label>
      <label className="check solo"><input type="checkbox" checked={hurt} onChange={e => setHurt(e.target.checked)} /><span><b>{t('looksHurt')}</b><small>{t('looksHurtSub')}</small></span></label>
      {error && <p className="error" role="alert">{t.error(error)}</p>}
      <p className="center small-text">{t('noAccount')}</p>
      <button className="btn pink" disabled={busy || !place}><Icon name="send" />{t(busy ? 'sending' : 'send')}</button>
    </>}
  </form>
}
