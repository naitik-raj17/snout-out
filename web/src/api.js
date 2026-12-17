import { fetchAuthSession } from 'aws-amplify/auth'

const API = import.meta.env.VITE_API

export async function call(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'content-type': 'application/json' }
  if (auth) headers.authorization = `Bearer ${(await fetchAuthSession()).tokens?.idToken}`
  let res
  try { res = await fetch(API + path, { method, headers, body: body && JSON.stringify(body) }) }
  catch { throw new Error('No connection. Check your internet and try again.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || (res.status === 429 ? 'Too many people right now. Wait a moment and try again.' : 'Something went wrong. Please try again.'))
  return data
}

// Photo links are re-signed on every refresh. Reuse a link for 50 minutes so photos don't reload.
const links = new Map()
const steady = url => {
  if (!url) return url
  const key = url.split('?')[0], old = links.get(key)
  if (old && Date.now() - old.at < 50 * 60e3) return old.url
  links.set(key, { url, at: Date.now() })
  return url
}
export const steadySpot = s => ({ ...s, photoUrl: steady(s.photoUrl), afterUrl: steady(s.afterUrl) })

// Shrink to a 1600 px JPEG on the phone: fast uploads, and location data inside the photo is dropped
export async function uploadPhoto(file) {
  let img
  try { img = await createImageBitmap(file) } catch { throw new Error("We couldn't read this photo. Please take it again.") }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const canvas = Object.assign(document.createElement('canvas'),
    { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85))
  const { key, url } = await call('/upload-url', { method: 'POST' })
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob }).catch(() => null)
  if (!res?.ok) throw new Error('The photo did not upload. Please try again.')
  return key
}

export const here = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('no location'))
  navigator.geolocation.getCurrentPosition(
    p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no, { enableHighAccuracy: true, timeout: 10000 })
})

export function deviceId() {
  let id = localStorage.getItem('device')
  if (!id) localStorage.setItem('device', id = crypto.randomUUID())
  return id
}

// Tonight's low, 6 PM to 8 AM. Sends only a rounded location (about 11 km).
export async function tonightLow({ lat, lon }) {
  const q = new URLSearchParams({ latitude: lat.toFixed(1), longitude: lon.toFixed(1), hourly: 'temperature_2m', timezone: 'Asia/Kolkata', forecast_days: 2 })
  const { hourly: h } = await (await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)).json()
  const day = h.time[0].slice(0, 10), next = h.time[24].slice(0, 10)
  return Math.round(Math.min(...h.temperature_2m.filter((_, i) => h.time[i] >= `${day}T18:00` && h.time[i] <= `${next}T08:00`)))
}
