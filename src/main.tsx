import { HeroUIProvider } from '@heroui/system'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import PopupPage from '@/features/popup/PopupPage'
import { applyThemeModeToDocument, getStoredThemeMode } from '@/shared/theme/storage'
import '@/tailwind.css'

getStoredThemeMode((mode) => {
  applyThemeModeToDocument(mode)

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HeroUIProvider>
        <PopupPage />
      </HeroUIProvider>
    </StrictMode>
  )
})
