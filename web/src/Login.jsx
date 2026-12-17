import { Authenticator } from '@aws-amplify/ui-react'
import '@aws-amplify/ui-react/styles.css'

// Loaded only when someone wants to volunteer, so reporting stays fast on mobile data
export default function Login() { return <Authenticator /> }
