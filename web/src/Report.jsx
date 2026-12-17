import { useEffect, useState } from 'react'
import { call, here, uploadPhoto } from './api.js'
import { PlacePicker } from './Maps.jsx'
import { shareText, spotUrl, whatsappUrl } from './spot.js'
import { useT } from './i18n.js'
import { Card, Dog, Icon } from './ui.jsx'

function Reported({ spot }) {
  const t = useT(), [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard.writeText(spotUrl(spot)).then(() => setCopied(true), () => {})
  return <div className="stack" role="status">
    <div className="mascot"><Dog /><span className="tag DONE">{t('live')}</span></div>
    <div className="center"><h2 className="big">{t(spot.merged ? 'merged' : 'thanks')}</h2><p>{t(spot.merged ? 'mergedSub' : 'thanksSub')}</p></div>
    <p className="dashed">{t('found', spot.animals, spot.urgent)} {spot.facesHidden > 0 && t('faces', spot.facesHidden)}</p>
    <Card tag={t('shareTag')}>
      <b>{t('preview')}</b>
      <div className="bubble">{shareText(spot, t)}<a href={`#/spot/${spot.spotId}`}>{t('view')}</a></div>
      <a className="btn whatsapp" href={whatsappUrl(spot, t)} target="_blank" rel="noreferrer"><Icon name="share" />{t('share')}</a>
      <div className="pair"><button className="btn" onClick={copy}>{t(copied ? 'copied' : 'copy')}</button>
        {navigator.share && <button className="btn" onClick={() => navigator.share({ text: shareText(spot, t), url: spotUrl(spot) }).catch(() => {})}>{t('more')}</button>}</div>
    </Card>
    <p className="center">{t('safety')}</p>
    <a className="btn dark" href="#/"><Icon name="map" />{t('toMap')}</a>
  </div>
}

export default function Report({ onSent }) {
  const t = useT()
  const [file, setFile] = useState(), [preview, setPreview] = useState()
  const [place, setPlace] = useState(), [locating, setLocating] = useState(false)
  const [note, setNote] = useState(''), [young, setYoung] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState(), [result, setResult] = useState()

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const pick = e => {
    const f = e.target.files[0]
    if (!f) return
    setFile(f); setError()
    if (!place) { setLocating(true); here().then(p => setPlace(old => old ?? p), () => {}).finally(() => setLocating(false)) }
  }
  const send = async e => {
    e.preventDefault(); setBusy(true); setError()
    try {
      const photoKey = await uploadPhoto(file)
      setResult(await call('/reports', { method: 'POST', body: { photoKey, ...place, note: note.trim(), young } }))
      window.scrollTo(0, 0); onSent()
    } catch (err) { setError(err) }
    setBusy(false)
  }
  if (result) return <Reported spot={result} />

  const camera = <input type="file" accept="image/*" capture="environment" onChange={pick} disabled={busy} />
  const steps = [['snap', !!file], ['whereStep', !!place], ['sendStep', false]]
  return <form className="stack" onSubmit={send}>
    <ol className="steps">{steps.map(([k, ok], i) => <li key={k} className={ok ? 'ok' : ''}><span>{ok ? '✓' : i + 1}</span>{t(k)}</li>)}</ol>
    {!file ? <label className="btn camera">{camera}<Dog asleep /><span className="row"><Icon name="camera" />{t('takePhoto')}</span></label>
      : <Card className="photo-card">{preview && <img src={preview} alt={t('photoOf')} />}
        <label className="btn small end">{camera}<Icon name="camera" />{t('retake')}</label></Card>}
    <p className="dashed">{t('photoHint')}</p>
    {file && <>
      <Card tag={t('whereStep')} tagLeft><p role="status">{t(place ? 'located' : locating ? 'locating' : 'noLocation')}</p>
        <PlacePicker value={place} onChange={setPlace} /></Card>
      <label className="check solo"><input type="checkbox" checked={young} onChange={e => setYoung(e.target.checked)} /><b>{t('young')}</b></label>
      <label className="field">{t('note')}<input value={note} maxLength={200} placeholder={t('notePh')} onChange={e => setNote(e.target.value)} /></label>
      {error && <p className="error" role="alert">{t.error(error)}</p>}
      <p className="center">{t('noAccount')}</p>
      <button className="btn pink" disabled={busy || !place}><Icon name="send" />{t(busy ? 'sending' : 'send')}</button>
    </>}
  </form>
}
