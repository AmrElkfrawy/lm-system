import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatName, formatTime } from '../../features/courses/format'
import { markRead, useNotifications } from '../../features/notifications/api'
import { useAppSelector } from '../../store/store'
import type { Notification } from '../../types/notification'
import styles from './Notifications.module.css'

function Notifications() {
  const { t } = useTranslation()
  const isTeacher = useAppSelector(
    (state) => state.auth.session?.user.role === 'teacher',
  )
  const { data: notifications, isError, refetch } = useNotifications()

  // Seeing the list is reading it, also when a new one arrives while it's open
  const newest = notifications?.[0]?.id
  const hasUnread = notifications?.some(({ is_read }) => !is_read)
  useEffect(() => {
    // Nothing to tell the reader if this fails: they just stay unread
    if (newest && hasUnread) markRead(newest).catch(() => {})
  }, [newest, hasUnread])

  return (
    <section className={styles.page}>
      <h1>{t('shell.notifications')}</h1>

      {isError && !notifications ? (
        <Message role="alert" title={t('notifications.loadError')}>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.tryAgain')}
          </Button>
        </Message>
      ) : !notifications ? (
        <p role="status">{t('notifications.loading')}</p>
      ) : notifications.length === 0 ? (
        <Message
          title={t('notifications.none')}
          text={
            isTeacher
              ? t('notifications.noneTeacher')
              : t('notifications.noneStudent')
          }
        />
      ) : (
        <ul className={styles.list}>
          {notifications.map((item) => (
            <li key={item.id} className={item.is_read ? undefined : styles.new}>
              <NotificationLink item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function NotificationLink({ item }: { item: Notification }) {
  const course = `/courses/${item.course}`
  return (
    <Link to={item.lesson ? `${course}/lessons/${item.lesson}` : course}>
      {/* "Sam Student <did this> Intro to Python" */}
      <Trans
        i18nKey={`notifications.${item.kind}`}
        values={{
          actor: formatName(item.actor),
          target: item.lesson_title ?? item.course_title,
        }}
        components={{ b: <strong dir="auto" /> }}
      />
      <span className={styles.time}>{formatTime(item.created_at)}</span>
    </Link>
  )
}

export default Notifications
