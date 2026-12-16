import { configure } from '@testing-library/react'

// Pages loaded on demand can take over a second the first time
configure({ asyncUtilTimeout: 5000 })

// jsdom has neither of these
window.matchMedia = () => ({ matches: false }) as MediaQueryList
window.scrollTo = () => {}
