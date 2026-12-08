import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-400-italic.css'
import '@fontsource/atkinson-hyperlegible-next/latin-500.css'
import '@fontsource/atkinson-hyperlegible-next/latin-600.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import App from './App.jsx'
import { migrateStorageKeys } from './storage-migration.js'
import './styles.css'
import './dark-theme.css'
import './accessibility.css'
import './brand-theme.css'
import './brand-accent-overrides.css'
import './notation-zoom.css'
import './background-gradients.css'
import './layout-fixes.css'
import './scratch-pad-tools.css'
import './calculator.css'
import './tutor-formatting.css'
import './chip-lab.css'
import './universal-search.css'
import './admin.css'
import './circuit-lab.css'

migrateStorageKeys()

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // A previously cached index.html can reference deleted hashed assets — when
    // an updated worker takes control, reload once so the page self-heals.
    const hadController = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) window.location.reload()
    })
    navigator.serviceWorker.register('/service-worker.js')
  })
}
