import { useTranslation } from 'react-i18next'
import PasswordForm from './PasswordForm'
import styles from './Settings.module.css'

function ChangePassword() {
  const { t } = useTranslation()
  return (
    <div className={styles.page}>
      <h1>{t('settings.changePassword')}</h1>
      <p className={styles.muted}>{t('settings.logsOut')}</p>
      <PasswordForm />
    </div>
  )
}

export default ChangePassword
