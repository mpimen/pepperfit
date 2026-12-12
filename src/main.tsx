import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App'
import { registerSW } from 'virtual:pwa-register'
import { applyTheme, watchSystemTheme } from './lib/theme'

applyTheme()
watchSystemTheme()

// Pide al navegador que no borre IndexedDB si se queda sin espacio.
void navigator.storage?.persist?.()

// Actualizaciones: una PWA instalada en iOS se suspende y se reanuda sin recargar, así que el navegador
// casi nunca vuelve a mirar si hay versión nueva. Se comprueba al volver a la app y cada hora; con
// registerType 'autoUpdate' la versión nueva se activa y recarga sola.
const CHECK_EVERY_MS = 60 * 60 * 1000
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => void reg.update().catch(() => {}) // sin red falla en silencio
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    setInterval(check, CHECK_EVERY_MS)
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
