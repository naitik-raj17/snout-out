import { Authenticator } from '@aws-amplify/ui-react'
import { I18n } from 'aws-amplify/utils'
import '@aws-amplify/ui-react/styles.css'
import { loginHindi, useT } from './i18n.js'
import { Dog } from './ui.jsx'

I18n.putVocabularies({ hi: loginHindi })

// Loaded only when someone wants to help, so reporting stays fast on mobile data
export default function Login() {
  const t = useT()
  I18n.setLanguage(t.lang)
  return <div className="stack login">
    <div className="mascot"><Dog fur="#CFC7BF" ear="#8C8178" muzzle="#F1ECE7" scarf="#6FB1FF" /><span className="chip"><b>{t('oneTap')}</b>{t('toHelp')}</span></div>
    <p className="center">{t('loginHelp')}</p>
    <Authenticator key={t.lang} />
    <p className="dashed">{t('onlyHelping')}</p>
  </div>
}
