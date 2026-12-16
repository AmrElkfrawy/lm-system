import { useAppSelector } from '../../store/store'
import DeactivateForm from './DeactivateForm'
import styles from './Settings.module.css'

function Deactivate() {
  const role = useAppSelector((state) => state.auth.session?.user.role)

  return (
    <div className={styles.page}>
      <h1>Deactivate account</h1>
      <p className={styles.muted}>
        You won’t be able to log in again unless an admin turns your account back
        on.{' '}
        {role === 'teacher'
          ? 'Your published courses stay online. Unpublish them first if you don’t want that.'
          : 'Your reviews and comments stay online.'}
      </p>
      <DeactivateForm />
    </div>
  )
}

export default Deactivate
