import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import './styles/app.css'
import './styles/account.css'
import './styles/recurrence.css'
import './styles/planning.css'
import './styles/gym.css'
import './styles/wellness.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
