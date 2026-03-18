import { HeroUIProvider } from '@heroui/system'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SettingsPage from '@/features/settings/SettingsPage'
import { applyThemeModeToDocument, getStoredThemeMode } from '@/shared/theme/storage'
import '@/tailwind.css'

getStoredThemeMode((mode) => {
  applyThemeModeToDocument(mode)

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HeroUIProvider>
        <SettingsPage />
      </HeroUIProvider>
    </StrictMode>
  )
})
