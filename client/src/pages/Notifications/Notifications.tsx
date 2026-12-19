import { useEffect } from 'react'
import { Link } from 'react-router'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatName, formatTime } from '../../features/courses/format'
import { markRead, useNotifications } from '../../features/notifications/api'
import { useAppSelector } from '../../store/store'
import type { Notification } from '../../types/notification'
import styles from './Notifications.module.css'

// "Sam Student <did this> Intro to Python"
const actions: Record<Notification['kind'], string> = {
  enrollment: 'enrolled in',
  review: 'reviewed',
  review_reply: 'replied to your review of',
  comment: 'commented on',
  comment_reply: 'replied to your comment on',
}

function Notifications() {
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
      <h1>Notifications</h1>

      {isError && !notifications ? (
        <Message role="alert" title="We couldn’t load your notifications">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !notifications ? (
        <p role="status">Loading your notifications…</p>
      ) : notifications.length === 0 ? (
        <Message
          title="Nothing new"
          text={
            isTeacher
              ? 'Enrollments, reviews and comments on your courses will appear here.'
              : 'Replies to your reviews and comments will appear here.'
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
      <strong>{formatName(item.actor)}</strong> {actions[item.kind]}{' '}
      <strong>{item.lesson_title ?? item.course_title}</strong>
      <span className={styles.time}>{formatTime(item.created_at)}</span>
    </Link>
  )
}

export default Notifications
