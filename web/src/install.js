import { useEffect, useState } from 'react'

// Chrome and Edge tell us when the app can be installed; keep that for our own button
let saved = null
const listeners = new Set(), tell = () => listeners.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e; tell() })
addEventListener('appinstalled', () => { saved = null; tell() })
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))

const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function useInstall() {
  const [, bump] = useState(0)
  useEffect(() => { const f = () => bump(n => n + 1); listeners.add(f); return () => listeners.delete(f) }, [])
  // Returns false when the browser has no install prompt, so we show the steps instead
  const install = async () => {
    if (!saved) return false
    const prompt = saved
    saved = null
    await prompt.prompt(); tell()
    return true
  }
  return { installed: isInstalled(), install }
}
