import { useMutation } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
          {t('messages.all')}
        </Link>
        <h2 id="chat-name">
          <PersonLink person={other} />
        </h2>
        {isOnline && <span className={styles.muted}>{t('common.online')}</span>}
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          {messages.isError && !messages.data ? (
            <MessageBox role="alert" title={t('messages.chatLoadError')}>
              <Button variant="secondary" onClick={() => messages.refetch()}>
                {t('common.tryAgain')}
              </Button>
            </MessageBox>
          ) : !messages.data ? (
            <p role="status">{t('messages.chatLoading')}</p>
          ) : (
            <>
              {messages.hasNextPage && (
                <Button
                  variant="quiet"
                  disabled={messages.isFetchingNextPage}
                  onClick={() => messages.fetchNextPage()}
                >
                  {t('messages.older')}
                </Button>
              )}
              {messages.data.length === 0 && (
                <p className={styles.muted}>
                  {t('messages.sayHello', { name: other.first_name })}
                </p>
              )}
              {/* Screen readers announce messages as they arrive */}
              <ul
                className={styles.messages}
                role="log"
                aria-label={t('common.messages')}
              >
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

const fileLabels = {
  image: 'messages.openImage',
  pdf: 'messages.openPdf',
  word: 'messages.openWord',
} as const

function MessageItem({ message, isOwn }: { message: Message; isOwn: boolean }) {
  const { t } = useTranslation()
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
        {is_deleted && t('common.messageDeleted')}
        {attachment && type && (
          <a href={attachment} target="_blank" rel="noreferrer">
            {type === 'image' ? (
              <img src={attachment} alt={t(fileLabels.image)} />
            ) : (
              t(fileLabels[type])
            )}
          </a>
        )}
        {text && (
          <p>
            <bdi>{text}</bdi>
          </p>
        )}
      </div>
      <div className={styles.meta}>
        {formatTime(message.created_at)}
        {message.is_edited && !is_deleted && t('messages.edited')}
        {isOwn && !is_deleted && (
          <Button
            variant="quiet"
            aria-label={t('messages.deleteLabel', {
              text: text || t('messages.file'),
            })}
            disabled={deleting.isPending}
            onClick={() => {
              if (window.confirm(t('messages.confirmDelete'))) deleting.mutate()
            }}
          >
            {t('common.delete')}
          </Button>
        )}
      </div>
    </li>
  )
}

export default Conversation
