import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerBuiltInModules } from './modules'

// Eingebaute Starter-Module vor dem ersten Render in der Registry anmelden.
registerBuiltInModules()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
