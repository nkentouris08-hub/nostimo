import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './config'
import i18n from './i18n'
import './index.css'
import App from './App.tsx'

document.title = `${APP_NAME}`
// Screen readers and hyphenation follow the page language.
const syncLang = (l: string) => (document.documentElement.lang = l === 'en' ? 'en' : 'el')
syncLang(i18n.resolvedLanguage ?? 'el')
i18n.on('languageChanged', syncLang)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
