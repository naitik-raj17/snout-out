import { useState } from 'react'
import { call } from './api.js'
import { useT } from './i18n.js'
import { Photo, Steps, useLoad } from './parts.jsx'
import { Card, Icon, useAddress } from './ui.jsx'

const NEXT = { SENT: 'ACCEPTED', ACCEPTED: 'ON_THE_WAY', ON_THE_WAY: 'PICKED_UP' }

// What a rescue sees from the secret link in the WhatsApp message. No login.
export default function Case({ token, onDemo }) {
  const t = useT(), path = `/case/${encodeURIComponent(token)}`, { data: c, error, reload } = useLoad(path, onDemo), address = useAddress(c)
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState()
  if (!c) return error ? <p className="error" role="alert">{t.error(error)}</p> : <p>{t('loading')}</p>
  const next = NEXT[c.status]
  const move = async () => {
    setBusy(true); setProblem()
    try { await call(path, { method: 'POST', body: { status: next } }) } catch (e) { setProblem(e) }
    await reload(); setBusy(false)
  }
  return <div className="stack"><p className="lead">{t('caseFor', c.rescue)}</p>
    <Card tag={t('INJURED')} kind="INJURED" className="photo-card"><Photo spot={c} /></Card>
    <div><h2 className="title">{c.note || t('animals', c.animals)}</h2><ul className="chips"><li>{t('animals', c.animals)}</li><li>{t.ago(c.reportedAt)}</li></ul></div>
    <section className="place"><Icon name="pin" /><span><b>{address || t('pinned')}</b></span><a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`}>{t('directions')}</a></section>
    <p className="dashed">{t(c.injuryReason === 'ai' ? 'hurtAi' : 'hurtReporter')} {t('notVet')}</p>
    <Card><Steps status={c.status} />
      {problem && <p className="error" role="alert">{t.error(problem)}</p>}
      {next ? <button className="btn pink" disabled={busy} onClick={move}>{t('do_' + next)}</button> : <p className="dashed" role="status">{t('caseDone')}</p>}</Card>
  </div>
}
