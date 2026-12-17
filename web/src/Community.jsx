import { useState } from 'react'
import { call } from './api.js'
import { useT } from './i18n.js'
import { Bar, NeedLogin, useLoad } from './parts.jsx'
import { Card, Dog, Icon } from './ui.jsx'

function Need({ need, user, mine = 0, changed }) {
  const t = useT(), left = need.qty - need.pledged, [qty, setQty] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState()
  const send = async (action, n) => {
    setBusy(true); setError()
    try { await call(`/needs/${need.needId}/${action}`, { method: 'POST', auth: true, body: { qty: n } }) } catch (e) { setError(e) }
    await changed(); setQty(1); setBusy(false)
  }
  const item = t('item', need.item)
  return <Card tag={need.rescue} kind="CLAIMED"><h2 className="title">{need.qty} {item}</h2>{need.note && <p>{need.note}</p>}
    <Bar value={need.pledged} max={need.qty} label={t('pledgedOf', need.pledged, need.qty)} />
    <div className="row between small-text"><b>{t('pledgedOf', need.pledged, need.qty)}</b><b>{t('deliveredN', need.delivered)}</b></div>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {mine > 0 && <div className="owed"><b>{t('youPledged', mine, item)}</b><button className="btn yellow small" disabled={busy} onClick={() => send('delivered', mine)}><Icon name="check" />{t('iDelivered')}</button></div>}
    {left === 0 ? <p className="dashed">{t('allPledged')}</p> : user && <form className="pledge" onSubmit={e => { e.preventDefault(); send('pledge', qty) }}>
      <label className="field">{t('howMany')}<input type="number" inputMode="numeric" min={1} max={left} required value={qty} onChange={e => setQty(e.target.value === '' ? '' : +e.target.value)} /></label>
      <button className="btn dark small" disabled={busy}>{t('pledge')}</button></form>}
  </Card>
}

export function Blankets({ user, me, refresh, onDemo }) {
  const t = useT(), { data, error, reload } = useLoad('/needs', onDemo)
  return <div className="stack"><p className="lead">{t('blanketSub')}</p>
    {error && <p className="error" role="alert">{t.error(error)}</p>}{!data && !error && <p>{t('loading')}</p>}
    {data?.length === 0 && <p className="dashed">{t('noNeeds')}</p>}
    {data?.map(n => <Need key={n.needId} need={n} user={user} mine={me?.pledges[n.needId]} changed={() => Promise.all([reload(), refresh()])} />)}
    {!user && data?.length > 0 && <NeedLogin text={t('pledgeLogin')} />}
  </div>
}

function Event({ event, user, rsvp, changed }) {
  const t = useT(), [blanket, setBlanket] = useState(rsvp ? rsvp.blankets > 0 : true), [busy, setBusy] = useState(false), [error, setError] = useState()
  const send = async body => {
    setBusy(true); setError()
    try { await call(`/events/${event.eventId}/rsvp`, { method: 'POST', auth: true, body }) } catch (e) { setError(e) }
    await changed(); setBusy(false)
  }
  return <><Card tag={t('pets')} kind="DONE" className="empty"><Dog /><h2 className="big">{event.title}</h2>
    <p className="row"><Icon name="clock" /><b>{t.date(event.startsAt)}</b></p><p className="row"><Icon name="pin" /><b>{event.place}</b></p></Card>
    <div className="tiles two"><div><b>{event.rsvps}</b>{t('coming')}</div><div><b>{event.blankets}</b>{t('blanketsPromised')}</div></div>
    <Card tag={t('readMe')} kind="URGENT"><h2>{t('rules')}</h2><ul className="bullets">{t('eventRules').map(r => <li key={r}>{r}</li>)}</ul></Card>
    {error && <p className="error" role="alert">{t.error(error)}</p>}
    {!user ? <NeedLogin text={t('rsvpLogin')} /> : <Card>{rsvp && <p className="dashed" role="status">{t('youreIn')}</p>}
      <label className="check"><input type="checkbox" checked={blanket} onChange={e => setBlanket(e.target.checked)} /><b>{t('bringOne')}</b></label>
      <button className="btn pink" disabled={busy || (rsvp && (rsvp.blankets > 0) === blanket)} onClick={() => send({ blanket })}>{t(rsvp ? 'updateRsvp' : 'rsvp')}</button>
      {rsvp && <button className="link" disabled={busy} onClick={() => send({ going: false })}>{t('cantCome')}</button>}</Card>}
  </>
}

export function Snoutfest({ user, me, refresh, onDemo }) {
  const t = useT(), { data, error, reload } = useLoad('/events', onDemo), event = data?.[0]
  return <div className="stack">{error && <p className="error" role="alert">{t.error(error)}</p>}{!data && !error && <p>{t('loading')}</p>}
    {data?.length === 0 && <p className="dashed">{t('noEvents')}</p>}
    {event && (!user || me) && <Event key={JSON.stringify(me?.rsvps[event.eventId] ?? null)} event={event} user={user} rsvp={me?.rsvps[event.eventId]} changed={() => Promise.all([reload(), refresh()])} />}
  </div>
}
