import { useCallback, useEffect, useRef, useState } from 'react'
import { metresBetween } from './spot.js'

// status: 'ask' (not asked yet), 'finding', 'on', 'blocked' (permission refused), 'failed' (no GPS fix)
export function useLocation() {
  const [status, setStatus] = useState('ask'), [loc, setLoc] = useState(null)
  const watch = useRef(null), last = useRef(null)

  const stop = () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); watch.current = null }
  const start = useCallback(() => {
    if (!navigator.geolocation) return setStatus('failed')
    stop()
    if (!last.current) setStatus('finding')
    watch.current = navigator.geolocation.watchPosition(p => {
      const next = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }, old = last.current
      setStatus('on')
      // Ignore jitter: update only when they've moved or the fix got clearly better
      if (old && metresBetween(old, next) < 8 && next.acc > old.acc * 0.8) return
      last.current = next; setLoc(next)
    }, e => {
      if (e.code === 1) { stop(); last.current = null; setLoc(null); setStatus('blocked') }
      else if (!last.current) setStatus('failed')
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 })
  }, [])

  useEffect(() => {
    let permission
    const sync = () => { if (permission.state === 'granted') start(); else if (permission.state === 'denied') setStatus('blocked'); else setStatus(s => (s === 'blocked' ? 'ask' : s)) }
    // Already allowed? Start quietly. Changed in browser settings? Pick it up without a reload.
    navigator.permissions?.query({ name: 'geolocation' }).then(p => { permission = p; sync(); p.addEventListener('change', sync) }, () => {})
    return () => { stop(); permission?.removeEventListener('change', sync) }
  }, [start])
  return { status, loc, start }
}
