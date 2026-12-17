import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { kindOf } from './spot.js'
import { useT } from './i18n.js'

const INDIA = [22.8, 79.5]
const PAW = '<svg class="paw" viewBox="0 0 64 56" aria-hidden="true"><ellipse cx="32" cy="39" rx="15" ry="13"/><circle cx="11" cy="26" r="7"/><circle cx="23" cy="12" r="7.5"/><circle cx="41" cy="12" r="7.5"/><circle cx="53" cy="26" r="7"/></svg>'
const GLYPH = { URGENT: '!', OPEN: PAW, STALE: '?', CLAIMED: '→', DONE: '✓' }
const pin = (kind, active) => L.divIcon({ className: '', iconSize: [36, 36], iconAnchor: [18, 18],
  html: `<span class="pin ${kind} ${active ? 'active' : ''}">${GLYPH[kind]}</span>` })

const Tiles = () => <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />

function Resize() { // also drops Leaflet's own credit; OpenStreetMap's stays. The map is hidden on phones while another screen is open
  const map = useMap()
  useEffect(() => {
    map.attributionControl.setPrefix(false)
    const o = new ResizeObserver(() => map.invalidateSize())
    o.observe(map.getContainer())
    return () => o.disconnect()
  }, [map])
  return null
}

function Focus({ spots, active, me }) {
  const map = useMap(), fitted = useRef(false)
  const [visible, setVisible] = useState(false) // fitting a hidden map (size 0) picks the wrong area
  useEffect(() => {
    const o = new ResizeObserver(([e]) => { map.invalidateSize(); setVisible(e.contentRect.width > 0) })
    o.observe(map.getContainer())
    return () => o.disconnect()
  }, [map])
  useEffect(() => {
    if (fitted.current || !visible || !spots?.length) return
    fitted.current = true
    if (!active) map.fitBounds(spots.map(s => [s.lat, s.lon]), { padding: [50, 50], maxZoom: 15 })
  }, [spots, active, map, visible])
  const lat = active?.lat, lon = active?.lon
  useEffect(() => { if (lat != null) map.setView([lat, lon], Math.max(map.getZoom(), 15)) }, [lat, lon, map])
  useEffect(() => { if (me) map.setView([me.lat, me.lon], 14) }, [me, map])
  return null
}

const youIcon = L.divIcon({ className: '', iconSize: [20, 20], html: '<span class="you"></span>' })

export function SpotMap({ spots, active, me, you, onOpen }) {
  const t = useT()
  return <MapContainer center={INDIA} zoom={5} className="map" zoomControl={false}>
    <Tiles /><Resize /><Focus spots={spots} active={active} me={me} />
    {you && <Marker position={[you.lat, you.lon]} icon={youIcon} title={t('you')} alt={t('you')} keyboard={false} />}
    {spots?.map(s => {
      const kind = kindOf(s), name = `${t(kind)}, ${t('animals', s.animals)}`
      return <Marker key={s.spotId} position={[s.lat, s.lon]} icon={pin(kind, s.spotId === active?.spotId)}
        title={name} alt={name} zIndexOffset={kind === 'URGENT' ? 500 : 0} eventHandlers={{ click: () => onOpen(s) }} />
    })}
  </MapContainer>
}

function Pick({ value, onChange }) {
  const map = useMap(), lat = value?.lat, lon = value?.lon
  useMapEvents({ click: e => onChange({ lat: e.latlng.lat, lon: e.latlng.wrap().lng }) })
  useEffect(() => { if (lat != null) map.setView([lat, lon], Math.max(map.getZoom(), 16)) }, [lat, lon, map])
  const icon = useMemo(() => pin('OPEN', true), [])
  return value && <Marker position={[lat, lon]} icon={icon} alt="" />
}
export const PlacePicker = props => <MapContainer center={INDIA} zoom={4} className="map">
  <Tiles /><Resize /><Pick {...props} />
</MapContainer>
