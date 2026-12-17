import { Suspense, lazy } from 'react'
import { metresBetween } from './spot.js'
import { useT } from './i18n.js'
import { useLoad } from './parts.jsx'
import { Card, Guard, Icon, useAddress } from './ui.jsx'

const HeatMap = lazy(() => import('./Maps.jsx').then(m => ({ default: m.HeatMap })))

function Place({ p, n }) {
  const t = useT(), address = useAddress(p), map = `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`
  return <Card className="spot-card"><div className="spot-row"><span className="rank-box">{n}</span><div><h2>{address || t('pinned')}</h2><small>{t('reportedTimes', p.reports)}</small></div></div>
    <p>{t('warmBox')}</p>
    <a className="btn yellow small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${t('planText', address)}\n${map}`)}`}><Icon name="home" />{t('plan')}</a></Card>
}

export default function Hotspots({ loc, onDemo }) {
  const t = useT(), { data, error } = useLoad('/hotspots', onDemo)
  const near = data?.places.filter(p => loc && metresBetween(loc, p) < 30000), anchor = near?.length ? loc : data?.places[0]
  const places = anchor ? data.places.filter(p => metresBetween(anchor, p) < 30000).slice(0, 5) : []
  return <div className="stack"><p className="lead">{t('shiverSub')}</p>
    {error && <p className="error" role="alert">{t.error(error)}</p>}{!data && !error && <p>{t('loading')}</p>}
    {data && places.length === 0 && <p className="dashed">{t('noShiver')}</p>}
    {places.length > 0 && <><Card tag={t('last30')} kind="dark" tagLeft className="heat"><div className="map-frame"><Guard fallback={<p className="dashed">{t('mapBroken')}</p>}><Suspense fallback={null}><HeatMap places={places} points={data.points} /></Suspense></Guard></div>
      <b className="small-text">{t('heatKey')}</b></Card>
      {places.map((p, i) => <Place key={`${p.lat},${p.lon}`} p={p} n={i + 1} />)}</>}
  </div>
}
