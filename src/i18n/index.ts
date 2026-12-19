import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { APP_NAME, DEFAULT_LANG } from '@/config'
import el from './el.json'
import en from './en.json'

// Greek on first visit. After that the stored choice wins. Browser language is ignored on purpose.
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { el: { translation: el }, en: { translation: en } },
    fallbackLng: DEFAULT_LANG,
    supportedLngs: ['el', 'en'],
    interpolation: { escapeValue: false, defaultVariables: { app: APP_NAME } },
    detection: { order: ['localStorage'], lookupLocalStorage: 'nostimo.lang', caches: ['localStorage'] },
    returnNull: false,
  })

const syncHtmlLang = (lng: string) => document.documentElement.setAttribute('lang', lng)
syncHtmlLang(i18n.resolvedLanguage ?? DEFAULT_LANG)
i18n.on('languageChanged', syncHtmlLang)

export default i18n
