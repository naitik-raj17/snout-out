import { useCallback, useEffect, useState } from 'react'
import { call } from './api.js'
import { useT } from './i18n.js'
import { Card, Dog, Icon } from './ui.jsx'

// Loads a public list, reloads on demand, and tells the header when it shows demo data
export function useLoad(path, onDemo) {
  const [data, setData] = useState(), [error, setError] = useState()
  const reload = useCallback(() => call(path).then(d => { setData(d); setError(); onDemo?.(JSON.stringify(d).includes('"demo":true')) }, setError), [path]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload() }, [reload])
  return { data, error, reload }
}

const COATS = [{}, { fur: '#CFC7BF', ear: '#8C8178', muzzle: '#F1ECE7' }, { fur: '#5A4A42', ear: '#3A2E29', muzzle: '#B79F90' }, { fur: '#F7EDE0', ear: '#D9BFA3', muzzle: '#FFFFFF' }]
const number = id => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
// The real photo, or a drawing when a spot has none
export function Photo({ spot, src = spot.photoUrl, small, className = '' }) {
  const t = useT(), done = spot.status === 'DONE'
  if (src) return <img className={className} src={src} alt={small ? '' : t('photoOf')} loading={small ? 'lazy' : undefined} />
  return <span className={`drawn ${className}`} role={small ? undefined : 'img'} aria-label={small ? undefined : t('drawing')} aria-hidden={small}>
    {Array.from({ length: small ? 1 : Math.min(3, spot.animals) }, (_, i) => <Dog key={i} {...COATS[(number(spot.spotId) + i) % 4]} scarf={done ? '#38B26B' : i % 2 ? '#6FB1FF' : '#FF4D6D'} asleep={done} />)}</span>
}

const STEPS = ['SENT', 'ACCEPTED', 'ON_THE_WAY', 'PICKED_UP']
export function Steps({ status }) {
  const t = useT(), at = STEPS.indexOf(status)
  return <ol className="track">{STEPS.map((s, i) => <li key={s} className={i <= at ? 'ok' : ''} aria-current={i === at ? 'step' : undefined}><span />{t('step_' + s)}</li>)}</ol>
}

export const toast = text => dispatchEvent(new CustomEvent('toast', { detail: text }))
export function Toast() {
  const [text, setText] = useState()
  useEffect(() => {
    let timer
    const show = e => { setText(e.detail); clearTimeout(timer); timer = setTimeout(setText, 3500) }
    addEventListener('toast', show)
    return () => { removeEventListener('toast', show); clearTimeout(timer) }
  }, [])
  return <div className="toast" role="status">{text && <span>{text}</span>}</div>
}

// A link that really calls or messages someone, except for made-up rescues
export function Contact({ demo, href, className, icon, children }) {
  const t = useT()
  return demo ? <button type="button" className={className} onClick={() => toast(t('demoNotSent'))}><Icon name={icon} />{children}</button>
    : <a className={className} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer"><Icon name={icon} />{children}</a>
}

export const Bar = ({ value, max, label }) => <div className="bar-track" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}><span style={{ width: `${Math.min(100, value / max * 100)}%` }} /></div>
export const NeedLogin = ({ text }) => { const t = useT(); return <Card><p>{text}</p><a className="btn dark small" href="#/settings">{t('logIn')}</a></Card> }
