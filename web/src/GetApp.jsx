import { useRef } from 'react'
import { isApple, useInstall } from './install.js'
import { useT } from './i18n.js'
import { Card, Icon } from './ui.jsx'

export function GetApp() {
  const t = useT(), { installed, install } = useInstall(), steps = useRef(null)
  if (installed) return null
  return <Card><h2>{t('appTitle')}</h2><p>{t('appSub')}</p>
    <button className="btn yellow" onClick={async () => { if (!await install()) steps.current.showModal() }}><Icon name="phone" />{t('install')}</button>
    <dialog ref={steps} className="card" aria-label={t('appTitle')} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <h2>{t('appTitle')}</h2><ol className="bullets">{t(isApple ? 'appleSteps' : 'otherSteps').map(s => <li key={s}>{s}</li>)}</ol>
      <button className="btn dark" onClick={() => steps.current.close()}>{t('close')}</button></dialog>
  </Card>
}
