import i18n, { type ParseKeys, type TOptions } from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './locales/ar.json'
import en from './locales/en.json'

// Each named in its own language, so people who can't read the current one find theirs
export const LANGUAGES = { en: 'English', ar: 'العربية' } as const
export type Language = keyof typeof LANGUAGES

// index.html reads the same key, so the page has the right direction from the first paint
const STORAGE_KEY = 'language'

function savedLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null // Storage is blocked: use English
  }
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  document.documentElement.dir = i18n.dir(language)
})

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: savedLanguage() ?? 'en',
  supportedLngs: Object.keys(LANGUAGES),
  fallbackLng: 'en',
  // React already escapes what it renders
  interpolation: { escapeValue: false },
  initAsync: false,
})

export function saveLanguage(language: Language) {
  i18n.changeLanguage(language)
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage is blocked: the choice lasts until reload
  }
}

// A form error for zod, looked up when the form is checked so it follows the language
export const say = (key: ParseKeys, options: TOptions = {}) => ({
  error: () => i18n.t(key, options),
})

// For Intl. Arabic keeps 0-9 digits, the same ones the translated text uses.
export const locale = () =>
  i18n.resolvedLanguage === 'ar' ? 'ar-u-nu-latn' : 'en-US'

export default i18n
