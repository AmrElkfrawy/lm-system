import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import styles from './ThemeToggle.module.css'

// shortcut: the icon won't update if the system theme changes while the page is open, listen to matchMedia if that matters
function getTheme() {
  return (
    document.documentElement.dataset.theme ??
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  )
}

function ThemeToggle() {
  const [theme, setTheme] = useState(getTheme)
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const Icon = nextTheme === 'light' ? Sun : Moon
  const label = `Switch to ${nextTheme} theme`

  function switchTheme() {
    document.documentElement.dataset.theme = nextTheme
    setTheme(nextTheme)
    try {
      localStorage.setItem('theme', nextTheme)
    } catch {
      // Storage is blocked: the choice lasts until reload
    }
  }

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={switchTheme}
      aria-label={label}
      title={label}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  )
}

export default ThemeToggle
