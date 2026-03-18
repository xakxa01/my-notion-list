import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import PopupPage from '@/features/popup/PopupPage'
import '@/tailwind.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PopupPage />
  </StrictMode>
)
