import { NavLink, useNavigate, useParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Trans, useTranslation } from 'react-i18next'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatName } from '../../features/courses/format'
import {
  acceptRequest,
  declineRequest,
  useConversations,
  useOnlineIds,
  useRequests,
} from '../../features/messaging/api'
import PersonLink from '../../features/profile/PersonLink'
import { useAppSelector } from '../../store/store'
import type { ChatRequest, Conversation as Chat } from '../../types/messaging'
import Conversation from './Conversation'
import styles from './Messages.module.css'

function Messages() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isTeacher = useAppSelector(
    (state) => state.auth.session?.user.role === 'teacher',
  )
  const { data: chats, isError, refetch } = useConversations()
  const { data: requests = [] } = useRequests()
  const onlineIds = useOnlineIds()
  const base = isTeacher ? '/teach/messages' : '/messages'

  if (isError && !chats)
    return (
      <Message role="alert" title={t('messages.loadError')}>
        <Button variant="secondary" onClick={() => refetch()}>
          {t('common.tryAgain')}
        </Button>
      </Message>
    )
  if (!chats) return <p role="status">{t('messages.loading')}</p>

  const open = chats.find((chat) => String(chat.id) === id)

  return (
    <div className={`${styles.page} ${id ? styles.isOpen : ''}`}>
      <div className={styles.side}>
        <h1>{t('common.messages')}</h1>
        {requests.length > 0 && (
          <section className={styles.requests}>
            <h2>{t('messages.requests')}</h2>
            <ul>
              {requests.map((request) => (
                <li key={request.id}>
                  <Request request={request} base={base} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {chats.length === 0 && (
          <p className={styles.muted}>
            {isTeacher
              ? t('messages.emptyTeacher')
              : t('messages.emptyStudent')}
          </p>
        )}
        <ul>
          {chats.map((chat) => (
            <li key={chat.id}>
              <ChatLink
                chat={chat}
                to={`${base}/${chat.id}`}
                isOnline={onlineIds.includes(chat.other_participant.id)}
              />
            </li>
          ))}
        </ul>
      </div>

      {open ? (
        <Conversation
          key={open.id}
          chat={open}
          base={base}
          isOnline={onlineIds.includes(open.other_participant.id)}
        />
      ) : id ? (
        <Message title={t('messages.notFound')}>
          <NavLink to={base}>{t('messages.back')}</NavLink>
        </Message>
      ) : (
        chats.length > 0 && (
          <p className={`${styles.muted} ${styles.empty}`}>
            {t('messages.choose')}
          </p>
        )
      )}
    </div>
  )
}

function Request({ request, base }: { request: ChatRequest; base: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const name = formatName(request.sender)
  const answering = useMutation({
    mutationFn: async (isAccepted: boolean) => {
      if (isAccepted) navigate(`${base}/${await acceptRequest(request.id)}`)
      else await declineRequest(request.id)
    },
    onError: (error) => toast.error(apiMessage(error)),
  })

  return (
    <>
      <p>
        <Trans
          i18nKey="messages.wants"
          components={{ person: <PersonLink person={request.sender} /> }}
        />
      </p>
      <div className={styles.actions}>
        <Button
          aria-label={t('messages.acceptName', { name })}
          disabled={answering.isPending}
          onClick={() => answering.mutate(true)}
        >
          {t('messages.accept')}
        </Button>
        <Button
          variant="quiet"
          aria-label={t('messages.declineName', { name })}
          disabled={answering.isPending}
          onClick={() => answering.mutate(false)}
        >
          {t('messages.decline')}
        </Button>
      </div>
    </>
  )
}

type ChatLinkProps = { chat: Chat; to: string; isOnline: boolean }

function ChatLink({ chat, to, isOnline }: ChatLinkProps) {
  const { t } = useTranslation()
  const latest = chat.latest_message
  return (
    <NavLink to={to} className={styles.chat}>
      <span className={styles.name}>
        {formatName(chat.other_participant)}
        {isOnline && (
          <span role="img" aria-label={t('common.online')} className={styles.dot} />
        )}
        {chat.unread_count > 0 && (
          <span className={styles.unread} aria-label={t('messages.unread', { count: chat.unread_count })}>
            {chat.unread_count}
          </span>
        )}
      </span>
      <p className={styles.preview} dir="auto">
        {!latest
          ? t('messages.none')
          : latest.is_deleted
            ? t('common.messageDeleted')
            : latest.text || t('messages.sentFile')}
      </p>
    </NavLink>
  )
}

export default Messages
