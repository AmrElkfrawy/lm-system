import { configure } from '@testing-library/react'
import './i18n'

// Pages loaded on demand can take over a second the first time
configure({ asyncUtilTimeout: 5000 })

// jsdom has none of these three
window.matchMedia = () => ({ matches: false }) as MediaQueryList
window.scrollTo = () => {}
window.IntersectionObserver = class {
  observe() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver

// Tests never open a real connection
window.WebSocket = class {
  close() {}
} as unknown as typeof WebSocket
