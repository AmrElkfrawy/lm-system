import 'i18next'
import type en from './locales/en.json'

// Type-checks every key passed to t() against the English file
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en }
  }
}
