// Maps, addresses and search from Amazon Location Service. The key only works from our own site.
const KEY = import.meta.env.VITE_MAP_KEY, REGION = import.meta.env.VITE_REGION
// The standard style, repainted in our own colours: yellow ground, white roads
const LAND = '#FFF3B0', BLOCK = '#FFE680', GREEN = '#DCE88F', WATER = '#A8D5FF', ROAD = '#FFFFFF', EDGE = '#EBCB45'
let style
export const mapStyle = () => style ??= fetch(`https://maps.geo.${REGION}.amazonaws.com/v2/styles/Standard/descriptor?key=${KEY}&color-scheme=Light&political-view=IND`)
  .then(r => { if (!r.ok) throw new Error(`map ${r.status}`); return r.json() })
  .then(s => ({ ...s, layers: s.layers.filter(l => !/oneway-arrow/.test(l.id)).map(l => {
    const from = l['source-layer'], paint = { ...l.paint }
    if (l.type === 'background') paint['background-color'] = LAND
    else if (l.type === 'fill') {
      delete paint['fill-pattern']; delete paint['fill-outline-color']
      paint['fill-color'] = from === 'water' ? WATER : /greenspace/.test(l.id) ? GREEN : BLOCK
    } else if (l.type === 'line' && from === 'water') paint['line-color'] = WATER
    else if (l.type === 'line' && from === 'buildings') paint['line-color'] = EDGE
    else if (l.type === 'line' && from === 'roads' && !/rail|ferry|pier/.test(l.id)) paint['line-color'] = /casing/.test(l.id) ? EDGE : ROAD
    return { ...l, paint }
  }) })).catch(e => { style = undefined; throw e })

async function places(path, body) {
  const res = await fetch(`https://places.geo.${REGION}.amazonaws.com/v2/${path}?key=${KEY}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error(`places ${res.status}`)
  return (await res.json()).ResultItems ?? []
}

const known = new Map()
export function addressOf({ lat, lon }, lang) {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)},${lang}` // about 10 m
  if (!known.has(key)) known.set(key, places('reverse-geocode', { QueryPosition: [lon, lat], MaxResults: 1, Language: lang }).then(([r]) => {
    const a = r?.Address ?? {}
    return [...new Set([a.Street, a.District, a.Locality].filter(Boolean))].slice(0, 2).join(', ') || r?.Title || ''
  }).catch(() => { known.delete(key); return '' }))
  return known.get(key)
}

export const searchPlaces = async (text, near, lang) =>
  (await places('suggest', { QueryText: text, BiasPosition: near ? [near.lon, near.lat] : [78.9, 22.5], MaxResults: 5, Language: lang,
    Filter: { IncludeCountries: ['IND'] }, AdditionalFeatures: ['Core'] }))
    .filter(r => r.Place?.Position).map(r => ({ id: r.Place.PlaceId, title: r.Title, detail: r.Place.Address?.Label, lat: r.Place.Position[1], lon: r.Place.Position[0] }))
