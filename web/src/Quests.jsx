import { useState } from 'react'
import { call } from './api.js'
import { useT } from './i18n.js'
import { Bar, NeedLogin, useLoad } from './parts.jsx'
import { Card, Dog, Icon } from './ui.jsx'

const BADGES = [['firstBoop', 'paw', '#FFE14D'], ['nightHowler', 'moon', '#6FB1FF'], ['snugMaker', 'home', '#FFD1DC'], ['coldSnap', 'snow', '#D6E8FF'], ['boxBarker', 'box', '#38B26B']]

function Profile({ me, refresh, reload }) {
  const t = useT(), [nickname, setNickname] = useState(me.nickname), [hostel, setHostel] = useState(me.hostel), [showMe, setShowMe] = useState(me.showMe)
  const [busy, setBusy] = useState(false), [error, setError] = useState(), [saved, setSaved] = useState(false)
  const save = async e => {
    e.preventDefault(); setBusy(true); setError(); setSaved(false)
    try { await call('/quests', { method: 'POST', auth: true, body: { nickname, hostel, showMe } }); setSaved(true); await Promise.all([refresh(), reload()]) } catch (err) { setError(err) }
    setBusy(false)
  }
  return <form onSubmit={save}><Card><h2>{t('joinPack')}</h2><p>{t('joinPackSub')}</p>
    <label className="field">{t('nickname')}<input value={nickname} required minLength={2} maxLength={24} autoComplete="nickname" onChange={e => setNickname(e.target.value)} /></label>
    <label className="field">{t('hostel')}<input value={hostel} required minLength={2} maxLength={24} placeholder={t('hostelPh')} onChange={e => setHostel(e.target.value)} /></label>
    <label className="switch"><span><b>{t('showMe')}</b><small>{t('showMeSub')}</small></span><input type="checkbox" role="switch" checked={showMe} onChange={e => setShowMe(e.target.checked)} /></label>
    {error && <p className="error" role="alert">{t.error(error)}</p>}{saved && <p className="dashed" role="status">{t('saved')}</p>}
    <button className="btn dark small" disabled={busy}>{t(busy ? 'saving' : 'save')}</button></Card></form>
}

export default function Quests({ user, me, refresh, onDemo }) {
  const t = useT(), { data, error, reload } = useLoad('/packs', onDemo)
  return <div className="stack">
    {user && me && <>
      <div className="level"><span className="avatar"><Dog /></span><div><small>{t('level', me.level.number)}</small><h2 className="title">{t('levels')[me.level.number - 1]}</h2>
        <Bar value={me.boops - me.level.from} max={(me.level.to ?? me.boops) - me.level.from || 1} label={t('boopsWord')} />
        <small>{me.level.to ? t('toNext', me.boops, me.level.to, t('levels')[me.level.number]) : t('topLevel', me.boops)}</small></div></div>
      <div className="tiles">{[['boops', 'boopsWord'], ['snouts', 'snoutsWarmed'], ['helped', 'spotsHelped']].map(([k, label]) => <div key={k}><b>{me[k]}</b>{t(label)}</div>)}</div>
      <Card><div className="row between"><h2>{t('badges')}</h2><small>{t('badgeCount', me.badges.length, BADGES.length)}</small></div>
        <ul className="badges">{BADGES.map(([k, icon, color]) => { const got = me.badges.includes(k); return <li key={k} className={got ? '' : 'locked'}>
          <span style={got ? { background: color } : undefined}><Icon name={icon} /></span><b>{t('b_' + k)}</b><small>{t('b_' + k + '_how')}</small>{!got && <small>{t('locked')}</small>}</li> })}</ul></Card></>}
    {!user && <NeedLogin text={t('questsLogin')} />}
    <Card tag={t('compete')} kind="URGENT"><div className="row between"><h2>{t('topPacks')}</h2><small>{t('thisWinter')}</small></div>
      {error && <p className="error" role="alert">{t.error(error)}</p>}
      {data?.packs.length === 0 && <p>{t('noPacks')}</p>}
      <ol className="ranks">{data?.packs.map((p, i) => <li key={p.hostel} className={me?.showMe && me.hostel.toLowerCase() === p.hostel.toLowerCase() ? 'mine' : ''}><b>{i + 1}</b><span>{p.hostel}</span><b>{t('boops', p.boops)}</b></li>)}</ol>
      {data?.scouts.length > 0 && <><h2>{t('topScouts')}</h2><ol className="ranks">{data.scouts.slice(0, 5).map((s, i) => <li key={i}><b>{i + 1}</b><span>{s.nickname}<small>{s.hostel} · {t('levels')[s.level - 1]}</small></span><b>{t('boops', s.boops)}</b></li>)}</ol></>}
      <a className="more" href="#/hotspots">{t('seeShiver')}</a></Card>
    <div className="pair links"><a className="btn small" href="#/blankets"><Icon name="blanket" />{t('blankets')}</a><a className="btn small" href="#/snoutfest"><Icon name="paw" />{t('snoutfest')}</a></div>
    {user && me && <Profile key={me.nickname + me.hostel + me.showMe} me={me} refresh={refresh} reload={reload} />}
  </div>
}
