import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '../../store/store'
import { reload, useConversations, useRequests } from './api'
import { openSocket } from './openSocket'

// Keeps messages, notifications and online status up to date, on every page
export function useLiveMessages() {
  const userId = useAppSelector((state) => state.auth.session?.user.id)
  const { data: conversations } = useConversations()
  const ids = conversations
    ?.map(({ id }) => id)
    .sort((a, b) => a - b)
    .join()

  // The API only sends events for conversations that existed when the socket
  // opened, so a new conversation needs new sockets
  useEffect(() => {
    // Also without conversations, because notifications come the same way
    if (!userId || ids === undefined) return
    const closeChat = openSocket('chat', (event) => {
      if (event?.event === 'notification.new') return reload('notifications')
      if (!event) {
        reload('notifications')
        return reload('conversations')
      }
      reload('conversations', 'list')
      reload('conversations', event.conversation_id)
    })
    const closePresence = openSocket('presence', () => reload('presence'))
    return () => {
      closeChat()
      closePresence()
    }
  }, [userId, ids])
}

// The menu link, with how many chats and requests are waiting
export function useMessagesLink(to: string) {
  const { t } = useTranslation()
  const { data: conversations = [] } = useConversations()
  const { data: requests = [] } = useRequests()
  const waiting =
    requests.length +
    conversations.filter(({ unread_count }) => unread_count > 0).length
  const label = waiting
    ? t('shell.messagesCount', { count: waiting })
    : t('common.messages')
  return { to, label, end: false }
}
