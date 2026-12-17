import { Component, useEffect, useState } from 'react'
import { addressOf } from './geo.js'
import { useT } from './i18n.js'

// Sticker Pop building blocks
export const Card = ({ tag, kind, tagLeft, className = '', children, ...rest }) =>
  <section className={`card ${className}`} {...rest}>{tag && <span className={`tag corner ${kind ?? ''} ${tagLeft ? 'left' : ''}`}>{tag}</span>}{children}</section>

// If part of the app can't load (no connection, say), the rest keeps working
export class Guard extends Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? this.props.fallback : this.props.children }
}

export function useAddress(place) {
  const t = useT(), [address, setAddress] = useState(''), lat = place?.lat, lon = place?.lon
  useEffect(() => {
    if (lat == null) return setAddress('')
    let live = true
    addressOf({ lat, lon }, t.lang).then(a => live && setAddress(a))
    return () => { live = false }
  }, [lat, lon, t])
  return address
}

const paths = {
  locate: 'M12 2v4M12 18v4M2 12h4M18 12h4M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0z', phone: 'M7 2h10v20H7zM12 6v7M9 10.5l3 3 3-3M10.5 18.5h3', grow: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7', map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  settings: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  pin: 'M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11zM14.2 10a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z', check: 'm4 12 5 5L20 6', send: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
  share: 'M8 11l8-5M8 13l8 5M8 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM21 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM21 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
}
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>

// The second O is Snoot's nose
export const Logo = () => <span className="logo" role="img" aria-label="Snout Out!"><span aria-hidden="true">SNOUT&nbsp;</span>
  <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#F2B880" stroke="#141414" strokeWidth="4" /><path d="M20 32C6 23 7 10 14.500 10Q18.500 10 20 14Q21.500 10 25.500 10C33 10 34 23 20 32z" fill="#141414" /><ellipse cx="14.500" cy="15.500" rx="2.600" ry="1.800" fill="#fff" /></svg>
  <span aria-hidden="true">UT!</span></span>

// Snoot: heart-shaped nose, pink scarf
export const Dog = ({ fur = '#F2B880', ear = '#B86E3C', muzzle = '#FBE0C3', scarf = '#FF4D6D', asleep }) =>
  <svg className="dog" viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="28" cy="50" rx="15" ry="27" fill={ear} transform="rotate(22 28 50)" /><ellipse cx="92" cy="50" rx="15" ry="27" fill={ear} transform="rotate(-22 92 50)" />
    <circle cx="60" cy="62" r="37" fill={fur} /><ellipse cx="60" cy="79" rx="19" ry="14" fill={muzzle} />
    {asleep ? <path d="M38 59q6 5 12 0M70 59q6 5 12 0" stroke="#141414" strokeWidth="3" fill="none" strokeLinecap="round" />
      : <><circle cx="44" cy="58" r="5.5" /><circle cx="76" cy="58" r="5.5" /><circle cx="46" cy="56" r="1.8" fill="#fff" /><circle cx="78" cy="56" r="1.8" fill="#fff" /></>}
    <path d="M60 81C47 73 49 63 55.500 63Q59 63 60 66Q61 63 64.500 63C71 63 73 73 60 81z" /><ellipse cx="55" cy="67" rx="2.200" ry="1.500" fill="#fff" />
    <path d="M60 81q-5 6-10 2M60 81q5 6 10 2" stroke="#141414" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <ellipse cx="33" cy="74" rx="6" ry="3.5" fill="#F59AA8" opacity=".7" /><ellipse cx="87" cy="74" rx="6" ry="3.5" fill="#F59AA8" opacity=".7" />
    <path d="M28 94q32 16 64 0l-3 11q-29 12-58 0z" fill={scarf} /><rect x="70" y="98" width="10" height="20" rx="4" fill={scarf} transform="rotate(-12 75 108)" />
  </svg>
