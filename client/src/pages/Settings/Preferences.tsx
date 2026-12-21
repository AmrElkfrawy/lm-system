import { getTheme, saveTheme, type Theme } from '../../features/theme/theme'
import { useAppSelector } from '../../store/store'
import styles from './Settings.module.css'

const themes: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System default' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function Preferences() {
  const userId = useAppSelector((state) => state.auth.session?.user.id)

  return (
    <div className={styles.page}>
      <h1>Settings</h1>
      <div className={styles.form}>
        {/* The key starts over if another tab switches the user */}
        <fieldset key={userId} className={styles.tags}>
          <legend>Theme</legend>
          <div>
            {themes.map(({ value, label }) => (
              <label key={value} className={styles.tag}>
                <input
                  type="radio"
                  name="theme"
                  defaultChecked={getTheme() === value}
                  onChange={() => userId && saveTheme(userId, value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className={styles.muted}>Saved in this browser.</p>
      </div>
    </div>
  )
}

export default Preferences
