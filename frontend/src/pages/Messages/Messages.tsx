import { NavLink, useNavigate, useParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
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
      <Message role="alert" title="We couldn’t load your messages">
        <Button variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </Message>
    )
  if (!chats) return <p role="status">Loading your messages…</p>

  const open = chats.find((chat) => String(chat.id) === id)

  return (
    <div className={`${styles.page} ${id ? styles.isOpen : ''}`}>
      <div className={styles.side}>
        <h1>Messages</h1>
        {requests.length > 0 && (
          <section className={styles.requests}>
            <h2>Requests</h2>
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
              ? 'No conversations yet. Students can ask to message you from your course pages.'
              : 'No conversations yet. To start one, open a course and ask to message its teacher.'}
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
        <Message title="We couldn’t find this conversation">
          <NavLink to={base}>Back to messages</NavLink>
        </Message>
      ) : (
        chats.length > 0 && (
          <p className={`${styles.muted} ${styles.empty}`}>
            Choose a conversation to read it.
          </p>
        )
      )}
    </div>
  )
}

function Request({ request, base }: { request: ChatRequest; base: string }) {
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
        <PersonLink person={request.sender} /> wants to message you.
      </p>
      <div className={styles.actions}>
        <Button
          aria-label={`Accept ${name}`}
          disabled={answering.isPending}
          onClick={() => answering.mutate(true)}
        >
          Accept
        </Button>
        <Button
          variant="quiet"
          aria-label={`Decline ${name}`}
          disabled={answering.isPending}
          onClick={() => answering.mutate(false)}
        >
          Decline
        </Button>
      </div>
    </>
  )
}

type ChatLinkProps = { chat: Chat; to: string; isOnline: boolean }

function ChatLink({ chat, to, isOnline }: ChatLinkProps) {
  const latest = chat.latest_message
  return (
    <NavLink to={to} className={styles.chat}>
      <span className={styles.name}>
        {formatName(chat.other_participant)}
        {isOnline && <span role="img" aria-label="Online" className={styles.dot} />}
        {chat.unread_count > 0 && (
          <span className={styles.unread} aria-label={`${chat.unread_count} unread`}>
            {chat.unread_count}
          </span>
        )}
      </span>
      <p className={styles.preview}>
        {!latest
          ? 'No messages yet'
          : latest.is_deleted
            ? 'Message deleted'
            : latest.text || 'Sent a file'}
      </p>
    </NavLink>
  )
}

export default Messages
