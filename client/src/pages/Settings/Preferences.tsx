import { useTranslation } from 'react-i18next'
import { getTheme, saveTheme, type Theme } from '../../features/theme/theme'
import { useAppSelector } from '../../store/store'
import styles from './Settings.module.css'

const themes: { value: Theme; label: 'system' | 'light' | 'dark' }[] = [
  { value: 'system', label: 'system' },
  { value: 'light', label: 'light' },
  { value: 'dark', label: 'dark' },
]

function Preferences() {
  const { t } = useTranslation()
  const userId = useAppSelector((state) => state.auth.session?.user.id)

  return (
    <div className={styles.page}>
      <h1>{t('settings.title')}</h1>
      <div className={styles.form}>
        {/* The key starts over if another tab switches the user */}
        <fieldset key={userId} className={styles.tags}>
          <legend>{t('settings.theme')}</legend>
          <div>
            {themes.map(({ value, label }) => (
              <label key={value} className={styles.tag}>
                <input
                  type="radio"
                  name="theme"
                  defaultChecked={getTheme() === value}
                  onChange={() => userId && saveTheme(userId, value)}
                />
                {t(`settings.${label}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className={styles.muted}>{t('settings.savedHere')}</p>
      </div>
    </div>
  )
}

export default Preferences
