import { useTranslation } from 'react-i18next'
import { useAppSelector } from '../../store/store'
import DeactivateForm from './DeactivateForm'
import styles from './Settings.module.css'

function Deactivate() {
  const { t } = useTranslation()
  const role = useAppSelector((state) => state.auth.session?.user.role)

  return (
    <div className={styles.page}>
      <h1>{t('settings.deactivate')}</h1>
      <p className={styles.muted}>
        {t('settings.deactivateIntro')}{' '}
        {role === 'teacher'
          ? t('settings.deactivateTeacher')
          : t('settings.deactivateStudent')}
      </p>
      <DeactivateForm />
    </div>
  )
}

export default Deactivate
