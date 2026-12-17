import { useEffect, useState } from 'react'
import { call, here, uploadPhoto } from './api.js'
import { PlacePicker } from './Maps.jsx'
import { whatsappUrl } from './spot.js'
import { useT } from './i18n.js'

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
      const spot = await call('/reports', { method: 'POST', body: { photoKey, ...place, note: note.trim(), young } })
      setResult(spot); onSent()
    } catch (err) { setError(err) }
    setBusy(false)
  }

  if (result) return <div className="stack" role="status">
    <h1>{t(result.merged ? 'merged' : 'thanks')}</h1>
    <p>{t('found', result.animals, result.urgent)} {result.facesHidden > 0 && t('faces', result.facesHidden)}</p>
    <img className="photo" src={result.photoUrl} alt={t('photoOf')} />
    <a className="btn whatsapp" href={whatsappUrl(result, t)} target="_blank" rel="noreferrer">{t('share')}</a>
    <a className="btn quiet" href={`#/spot/${result.spotId}`}>{t('view')}</a>
  </div>

  const camera = <input type="file" accept="image/*" capture="environment" onChange={pick} disabled={busy} />
  return <form className="stack" onSubmit={send}>
    <h1>{t('report')}</h1>
    {!file ? <label className="btn camera">{camera}<svg className="paw" viewBox="0 0 64 56" aria-hidden="true"><ellipse cx="32" cy="39" rx="15" ry="13"/><circle cx="11" cy="26" r="7"/><circle cx="23" cy="12" r="7.5"/><circle cx="41" cy="12" r="7.5"/><circle cx="53" cy="26" r="7"/></svg>{t('takePhoto')}</label> : <>
      {preview && <img className="photo" src={preview} alt={t('photoOf')} />}
      <label className="btn quiet">{camera}{t('retake')}</label>
    </>}
    <p className="hint">{t('photoHint')}</p>
    {file && <>
      <h2>{t('where')}</h2>
      <p className="hint" role="status">{t(place ? 'located' : locating ? 'locating' : 'noLocation')}</p>
      <PlacePicker value={place} onChange={setPlace} />
      <label className="check"><input type="checkbox" checked={young} onChange={e => setYoung(e.target.checked)} />{t('young')}</label>
      <label className="field">{t('note')}<input value={note} maxLength={200} placeholder={t('notePh')} onChange={e => setNote(e.target.value)} /></label>
      {error && <p className="error" role="alert">{t.error(error)}</p>}
      <button className="btn primary" disabled={busy || !place}>{t(busy ? 'sending' : 'send')}</button>
    </>}
  </form>
}
