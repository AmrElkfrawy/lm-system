import PasswordForm from './PasswordForm'
import styles from './Settings.module.css'

function ChangePassword() {
  return (
    <div className={styles.page}>
      <h1>Change password</h1>
      <p className={styles.muted}>This logs you out everywhere, including here.</p>
      <PasswordForm />
    </div>
  )
}

export default ChangePassword
