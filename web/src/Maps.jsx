import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { addressOf, mapStyle, searchPlaces } from './geo.js'
import { kindOf, metresBetween } from './spot.js'
import { useT } from './i18n.js'
import { Icon } from './ui.jsx'

maplibregl.setWorkerUrl(workerUrl)

const INDIA = { center: [79.5, 22.8], zoom: 3.6 }
const PAW = '<svg class="paw" viewBox="0 0 64 56" aria-hidden="true"><ellipse cx="32" cy="39" rx="15" ry="13"/><circle cx="11" cy="26" r="7"/><circle cx="23" cy="12" r="7.5"/><circle cx="41" cy="12" r="7.5"/><circle cx="53" cy="26" r="7"/></svg>'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Creates the map once. `ready` turns true when it's loaded AND on screen: a hidden map can't be fitted.
function useMap(view, options) {
  const box = useRef(null), [map, setMap] = useState(null), [loaded, setLoaded] = useState(false), [visible, setVisible] = useState(false), [broken, setBroken] = useState(false)
  useEffect(() => {
    let m
    try { m = new maplibregl.Map({ container: box.current, ...view, ...options, attributionControl: false, dragRotate: false, pitchWithRotate: false }) }
    catch { setBroken(true); return } // no WebGL: the list still works
    m.touchZoomRotate.disableRotation()
    m.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    let open = true
    mapStyle().then(style => open && m.setStyle(style), () => open && setBroken(true))
    m.once('load', () => setLoaded(true))
    const o = new ResizeObserver(([e]) => { setVisible(e.contentRect.width > 0 && e.contentRect.height > 0) })
    o.observe(box.current)
    setMap(m)
    return () => { open = false; o.disconnect(); m.remove() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return { box, map, ready: loaded && visible, loaded, broken }
}

const ring = ({ lat, lon, acc }) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [Array.from({ length: 49 }, (_, i) => {
  const a = i / 48 * 2 * Math.PI, r = Math.min(acc, 2000) / 111320
  return [lon + r * Math.cos(a) / Math.cos(lat * Math.PI / 180), lat + r * Math.sin(a)]
})] } })

// Your dot, with a ring showing how accurate it is
function useMe(map, loaded, loc, label) {
  const dot = useRef(null)
  useEffect(() => {
    if (!map || !loaded) return
    if (!loc) { dot.current?.remove(); dot.current = null; map.getSource('me')?.setData({ type: 'FeatureCollection', features: [] }); return }
    if (map.getSource('me')) map.getSource('me').setData(ring(loc))
    else {
      map.addSource('me', { type: 'geojson', data: ring(loc) })
      map.addLayer({ id: 'me', type: 'fill', source: 'me', paint: { 'fill-color': '#141414', 'fill-opacity': 0.12 } })
    }
    if (!dot.current) {
      const el = Object.assign(document.createElement('div'), { className: 'you', title: label })
      dot.current = new maplibregl.Marker({ element: el }).setLngLat([loc.lon, loc.lat]).addTo(map)
    } else dot.current.setLngLat([loc.lon, loc.lat])
  }, [map, loaded, loc, label])
}

export default function SpotMap({ spots, selected, loc, recenter, still, onTap, onSelect }) {
  const t = useT(), { box, map, ready, loaded, broken } = useMap(INDIA)
  const pins = useRef(new Map()), framed = useRef(''), act = useRef({})
  useEffect(() => { act.current = { onTap: still ? onTap : undefined, onSelect } })
  useMe(map, loaded, loc, t('you'))

  useEffect(() => {
    if (!map || !spots) return
    const left = new Map(pins.current)
    for (const s of spots) {
      const kind = kindOf(s)
      let pin = left.get(s.spotId)
      left.delete(s.spotId)
      if (!pin) {
        const el = document.createElement('button')
        el.type = 'button'
        el.addEventListener('click', e => { e.stopPropagation(); act.current.onSelect(s.spotId) })
        pin = new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map)
        pins.current.set(s.spotId, pin)
      }
      const el = pin.getElement()
      for (const c of ['URGENT', 'OPEN', 'STALE', 'CLAIMED', 'DONE']) el.classList.toggle(c, c === kind)
      el.classList.add('pin'); el.classList.toggle('active', s.spotId === selected)
      el.dataset.kind = kind; if (!el.firstChild) el.innerHTML = `<span>${PAW}</span>`
      el.setAttribute('aria-label', `${t(kind)}, ${t('animals', s.animals)}${s.note ? `, ${s.note}` : ''}`)
      el.style.zIndex = s.spotId === selected ? 3 : kind === 'URGENT' ? 2 : 1
    }
    for (const [id, pin] of left) { pin.remove(); pins.current.delete(id) }
  }, [map, spots, selected, t])

  // Inside the page the map stays put, so a thumb can scroll past it. Tap to open it big and move around.
  useEffect(() => {
    if (!map) return
    for (const h of [map.dragPan, map.scrollZoom, map.doubleClickZoom, map.touchZoomRotate]) if (still) h.disable(); else h.enable()
    map.touchZoomRotate.disableRotation()
  }, [map, still])
  useEffect(() => {
    if (!map) return
    const tap = () => act.current.onTap?.()
    map.on('click', tap)
    return () => map.off('click', tap)
  }, [map])

  const padding = { top: 44, bottom: 62, left: 40, right: 64 } // clear of the buttons and the map credit
  // First view: around you once we know where you are, otherwise around the spots
  useEffect(() => {
    if (!ready || framed.current === 'me' || selected) return
    const near = loc ? (spots ?? []).filter(s => metresBetween(loc, s) < 5000) : spots ?? []
    const points = loc ? [loc, ...near] : near
    if (!points.length || (!loc && framed.current === 'spots')) return
    framed.current = loc ? 'me' : 'spots'
    const b = new maplibregl.LngLatBounds()
    for (const p of points) b.extend([p.lon, p.lat])
    map.fitBounds(b, { padding, maxZoom: 15.5, duration: 0 })
  }, [ready, loc, spots, selected]) // eslint-disable-line react-hooks/exhaustive-deps

  const target = spots?.find(s => s.spotId === selected), lat = target?.lat, lon = target?.lon
  useEffect(() => { if (ready && lat != null) map.easeTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), 14.5), padding, duration: calm() ? 0 : 500 }) }, [ready, lat, lon]) // eslint-disable-line react-hooks/exhaustive-deps
  const hasLoc = !!loc
  useEffect(() => { if (ready && recenter && loc) map.easeTo({ center: [loc.lon, loc.lat], zoom: 16, padding, duration: calm() ? 0 : 600 }) }, [ready, recenter, hasLoc]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="map" ref={box} data-ready={ready}>{broken && <p className="dashed">{t('mapBroken')}</p>}</div>
}

// Slide the map under a fixed pin. More precise with a thumb than tapping or dragging a small marker.
export function PlacePicker({ value, onChange, loc, locStatus, onLocate, minZoom = 15 }) {
  const t = useT()
  const { box, map, ready, loaded, broken } = useMap(value ? { center: [value.lon, value.lat], zoom: Math.max(minZoom, 12) } : INDIA)
  const touched = useRef(!!value), [far, setFar] = useState(!value), [address, setAddress] = useState(''), [text, setText] = useState(''), [found, setFound] = useState([])
  const change = useRef(onChange)
  useEffect(() => { change.current = onChange })
  useMe(map, loaded, loc, t('you'))

  useEffect(() => {
    if (!map) return
    const hand = e => { if (e.originalEvent) touched.current = true }
    const settle = () => {
      const { lat, lng } = map.getCenter().wrap(), close = map.getZoom() >= minZoom - 0.01
      setFar(!close)
      if (!box.current?.clientWidth) return // hidden or already closed
      change.current(close ? { lat: +lat.toFixed(6), lon: +lng.toFixed(6) } : undefined)
    }
    map.on('movestart', hand); map.on('moveend', settle)
    return () => { map.off('movestart', hand); map.off('moveend', settle) }
  }, [map, minZoom, box])

  // Follow GPS as it sharpens, until they move the map themselves
  useEffect(() => { if (ready && loc && !touched.current) map.jumpTo({ center: [loc.lon, loc.lat], zoom: Math.max(minZoom, 17) }) }, [ready, loc, map, minZoom])
  const goTo = p => map?.flyTo({ center: [p.lon, p.lat], zoom: Math.max(minZoom, 17), duration: calm() ? 0 : 700 })

  const lat = value?.lat, lon = value?.lon
  useEffect(() => {
    if (lat == null) return setAddress('')
    let live = true
    const timer = setTimeout(() => addressOf({ lat, lon }, t.lang).then(a => live && setAddress(a)), 400)
    return () => { live = false; clearTimeout(timer) }
  }, [lat, lon, t])
  useEffect(() => {
    if (text.trim().length < 3) return setFound([])
    let live = true
    const timer = setTimeout(() => searchPlaces(text.trim(), loc, t.lang).then(r => live && setFound(r), () => {}), 350)
    return () => { live = false; clearTimeout(timer) }
  }, [text, loc, t])

  return <div className="picker">
    <div className="search"><input type="search" value={text} placeholder={t('searchPh')} aria-label={t('searchPh')} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
      {found.length > 0 && <ul>{found.map(r => <li key={r.id}><button type="button" onClick={() => { touched.current = true; goTo(r); setText(''); setFound([]) }}><b>{r.title}</b><small>{r.detail}</small></button></li>)}</ul>}</div>
    <div className="map-box"><div className="map" ref={box} data-ready={ready}>{broken && <p className="dashed">{t('mapBroken')}</p>}</div>
      <span className={`aim ${far ? 'far' : ''}`} aria-hidden="true">{/* the pin's tip marks the exact centre */}</span>
      <button type="button" className="round locate" aria-label={t('useHere')} onClick={() => { touched.current = false; onLocate(); if (loc) goTo(loc) }}><Icon name="locate" /></button></div>
    <div className="where" role="status"><Icon name="pin" /><span><b>{far ? t(locStatus === 'finding' ? 'locating' : 'zoomIn') : address || t('pinned')}</b>
      <small>{far ? t(locStatus === 'blocked' ? 'blockedShort' : 'pickHow') : loc && !touched.current ? t('accuracy', Math.max(5, Math.round(loc.acc))) : t('pickHow')}</small></span></div>
  </div>
}

// Shiver spots: a heat layer from a month of reports, with the busiest places numbered
export function HeatMap({ places, points }) {
  const t = useT(), { box, map, ready, loaded, broken } = useMap(INDIA, { interactive: false })
  useEffect(() => {
    if (!map || !loaded) return
    const data = { type: 'FeatureCollection', features: points.map(([lat, lon, weight]) => ({ type: 'Feature', properties: { weight }, geometry: { type: 'Point', coordinates: [lon, lat] } })) }
    if (map.getSource('heat')) return map.getSource('heat').setData(data)
    map.addSource('heat', { type: 'geojson', data })
    map.addLayer({ id: 'heat', type: 'heatmap', source: 'heat', paint: { 'heatmap-weight': ['interpolate', ['linear'], ['get', 'weight'], 0, 0, 4, 1], 'heatmap-radius': 46, 'heatmap-intensity': 0.55, 'heatmap-opacity': 0.85,
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,77,109,0)', 0.15, 'rgba(255,159,28,.55)', 0.5, 'rgba(255,77,109,.8)', 1, '#E0123F'] } })
  }, [map, loaded, points])
  useEffect(() => {
    if (!ready) return
    const marks = places.map((p, i) => new maplibregl.Marker({ element: Object.assign(document.createElement('span'), { className: 'rank', textContent: i + 1 }) }).setLngLat([p.lon, p.lat]).addTo(map))
    const b = new maplibregl.LngLatBounds()
    for (const p of places) b.extend([p.lon, p.lat])
    map.fitBounds(b, { padding: 70, maxZoom: 15, duration: 0 })
    return () => marks.forEach(m => m.remove())
  }, [map, ready, places.map(p => `${p.lat},${p.lon}`).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="map" ref={box} data-ready={ready} role="img" aria-label={t('heatLabel', places.length)}>{broken && <p className="dashed">{t('mapBroken')}</p>}</div>
}
