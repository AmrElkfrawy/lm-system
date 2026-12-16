export type Theme = 'system' | 'light' | 'dark'

// index.html reads the same key, so the theme is right from the first paint
const storageKey = (userId: number) => `theme-${userId}`

export const getTheme = () =>
  (document.documentElement.dataset.theme ?? 'system') as Theme

function applyTheme(theme: string | null) {
  // Without the attribute, the page follows the system
  if (theme && theme !== 'system') document.documentElement.dataset.theme = theme
  else delete document.documentElement.dataset.theme
}

export function saveTheme(userId: number, theme: Theme) {
  applyTheme(theme)
  try {
    localStorage.setItem(storageKey(userId), theme)
  } catch {
    // Storage is blocked: the choice lasts until reload
  }
}

// Visitors always get the system theme
export function applySavedTheme(userId?: number) {
  let theme = null
  try {
    if (userId) theme = localStorage.getItem(storageKey(userId))
  } catch {
    // Storage is blocked: follow the system theme
  }
  applyTheme(theme)
}
