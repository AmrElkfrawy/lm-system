import { useTranslation } from 'react-i18next'
import type { Course } from '../../../types/course'
import styles from './StatusBadge.module.css'

function StatusBadge({ status }: Pick<Course, 'status'>) {
  const { t } = useTranslation()
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      {status === 'published' ? t('teach.published') : t('teach.draft')}
    </span>
  )
}

export default StatusBadge
