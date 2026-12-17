import { createRoot } from 'react-dom/client'
import { Amplify } from 'aws-amplify'
import '@fontsource/baloo-2/700.css'
import '@fontsource/hind/400.css'
import '@fontsource/hind/600.css'
import 'leaflet/dist/leaflet.css'
import './style.css'
import App from './App.jsx'

Amplify.configure({ Auth: { Cognito: {
  userPoolId: import.meta.env.VITE_USER_POOL_ID,
  userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID,
  loginWith: { email: true } } } })

createRoot(document.getElementById('root')).render(<App />)
