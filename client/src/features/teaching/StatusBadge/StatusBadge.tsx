import type { Course } from '../../../types/course'
import styles from './StatusBadge.module.css'

function StatusBadge({ status }: Pick<Course, 'status'>) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      {status === 'published' ? 'Published' : 'Draft'}
    </span>
  )
}

export default StatusBadge
