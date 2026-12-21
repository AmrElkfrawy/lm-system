import { useMutation } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import MessageBox from '../../components/Message/Message'
import { formatTime } from '../../features/courses/format'
import { deleteMessage, markRead, useMessages } from '../../features/messaging/api'
import PersonLink from '../../features/profile/PersonLink'
import type { Conversation as Chat, Message } from '../../types/messaging'
import Compose from './Compose'
import styles from './Messages.module.css'

function onVisibilityChange(callback: () => void) {
  document.addEventListener('visibilitychange', callback)
  return () => document.removeEventListener('visibilitychange', callback)
}

type ConversationProps = { chat: Chat; base: string; isOnline: boolean }

function Conversation({ chat, base, isOnline }: ConversationProps) {
  const messages = useMessages(chat.id)
  const isVisible = useSyncExternalStore(
    onVisibilityChange,
    () => document.visibilityState === 'visible',
  )
  const other = chat.other_participant

  // Messages that arrive in a background tab stay unread until it is opened
  const hasLoaded = messages.isSuccess
  useEffect(() => {
    if (isVisible && hasLoaded && chat.unread_count > 0)
      // Nothing to tell the reader if this fails: the chat just stays unread
      markRead(chat.id).catch(() => {})
  }, [isVisible, hasLoaded, chat.unread_count, chat.id])

  return (
    <section className={styles.conversation} aria-labelledby="chat-name">
      <header className={styles.header}>
        <Link to={base} className={styles.back}>
          All messages
        </Link>
        <h2 id="chat-name">
          <PersonLink person={other} />
        </h2>
        {isOnline && <span className={styles.muted}>Online</span>}
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          {messages.isError && !messages.data ? (
            <MessageBox role="alert" title="We couldn’t load this conversation">
              <Button variant="secondary" onClick={() => messages.refetch()}>
                Try again
              </Button>
            </MessageBox>
          ) : !messages.data ? (
            <p role="status">Loading messages…</p>
          ) : (
            <>
              {messages.hasNextPage && (
                <Button
                  variant="quiet"
                  disabled={messages.isFetchingNextPage}
                  onClick={() => messages.fetchNextPage()}
                >
                  Show older messages
                </Button>
              )}
              {messages.data.length === 0 && (
                <p className={styles.muted}>Say hello to {other.first_name}.</p>
              )}
              {/* Screen readers announce messages as they arrive */}
              <ul className={styles.messages} role="log" aria-label="Messages">
                {messages.data.map((message) => (
                  <MessageItem
                    key={message.id}
                    message={message}
                    isOwn={message.sender.id !== other.id}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <Compose chatId={chat.id} />
    </section>
  )
}

const fileLabels = { image: 'Open image', pdf: 'Open PDF', word: 'Open Word document' }

function MessageItem({ message, isOwn }: { message: Message; isOwn: boolean }) {
  const { text, attachment, attachment_type: type, is_deleted } = message
  const deleting = useMutation({
    mutationFn: () => deleteMessage(message.id),
    onError: (error) => toast.error(apiMessage(error)),
  })
  const className = [
    styles.message,
    isOwn && styles.own,
    is_deleted && styles.deleted,
  ]

  return (
    <li className={className.filter(Boolean).join(' ')}>
      <div className={styles.bubble}>
        {is_deleted && 'Message deleted'}
        {attachment && type && (
          <a href={attachment} target="_blank" rel="noreferrer">
            {type === 'image' ? (
              <img src={attachment} alt={fileLabels.image} />
            ) : (
              fileLabels[type]
            )}
          </a>
        )}
        {text && <p>{text}</p>}
      </div>
      <div className={styles.meta}>
        {formatTime(message.created_at)}
        {message.is_edited && !is_deleted && ', edited'}
        {isOwn && !is_deleted && (
          <Button
            variant="quiet"
            aria-label={`Delete message: ${text || 'file'}`}
            disabled={deleting.isPending}
            onClick={() => {
              if (window.confirm('Delete this message for both of you?'))
                deleting.mutate()
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </li>
  )
}

export default Conversation
