import { Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { useNotifications } from '../../features/notifications/api'
import type { User } from '../../types/auth'
import styles from './NotificationBell.module.css'

function NotificationBell({ user }: { user: User }) {
  const { t } = useTranslation()
  const { data: notifications = [] } = useNotifications()
  const unread = notifications.filter(({ is_read }) => !is_read).length
  const count = unread > 9 ? '9+' : unread

  return (
    <NavLink
      to={`${user.role === 'teacher' ? '/teach' : ''}/notifications`}
      className={styles.bell}
      aria-label={
        unread
          ? t('shell.notificationsCount', { count })
          : t('shell.notifications')
      }
    >
      <Bell size={22} aria-hidden />
      {unread > 0 && <span className={styles.count}>{count}</span>}
    </NavLink>
  )
}

export default NotificationBell
