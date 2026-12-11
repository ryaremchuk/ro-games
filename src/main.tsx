import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.tsx'
import { setupSWUpdates } from './shared/swUpdate'
import './index.css'

// iPadOS can identify itself as a Mac when requesting desktop sites.
const isIPad =
  /\biPad\b/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone
if (isIPad && (iosStandalone || window.matchMedia('(display-mode: standalone)').matches)) {
  document.documentElement.classList.add('ipad-home-screen')
}

setupSWUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
