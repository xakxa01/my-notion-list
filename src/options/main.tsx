import { HeroUIProvider } from '@heroui/system'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SettingsPage from '@/features/settings/SettingsPage'
import '@/tailwind.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HeroUIProvider>
      <SettingsPage />
    </HeroUIProvider>
  </StrictMode>
)
