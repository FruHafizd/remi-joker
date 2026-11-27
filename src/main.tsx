import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { BACK_URI } from './ui/CardView'
import './ui/styles.css'

document.documentElement.style.setProperty('--back', BACK_URI)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
