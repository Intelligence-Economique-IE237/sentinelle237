import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from '@/components/mira/Toaster'
import { AuthProvider } from '@/context/AuthContext'
import { CacheProvider } from '@/context/CacheContext'
import './index.css'
import App from './App.tsx'
import { setupPwa } from '@/lib/pwa'
import { initTheme } from '@/lib/theme'
import { initAccessibilite } from '@/lib/accessibilite'

// Mode jour / nuit : appliqué avant le premier rendu (suit l'appareil par défaut)
document.documentElement.classList.remove("dark")
initTheme()
initAccessibilite()

// Application web installable : service worker + invitation à installer
setupPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <AuthProvider>
        <CacheProvider>
          <BrowserRouter>
            <Toaster>
              <App />
            </Toaster>
          </BrowserRouter>
        </CacheProvider>
      </AuthProvider>
  </StrictMode>,
)