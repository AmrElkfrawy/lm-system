import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { queryClient, useAppSelector } from '../../store/store'
import type { ChatRequest, Conversation, Message } from '../../types/messaging'

// shortcut: requests, new conversations and notifications are not pushed, so they can take
// this long to appear. Add socket events for them when that feels slow.
export const POLL_MS = 30_000

export const reload = (...queryKey: unknown[]) =>
  queryClient.invalidateQueries({ queryKey })

const useIsLoggedIn = () => useAppSelector((state) => state.auth.session !== null)

export async function getResults<T>(url: string) {
  const { data } = await api.get<{ results: T[] }>(url)
  return data.results
}

export const useConversations = () =>
  useQuery({
    queryKey: ['conversations', 'list'],
    queryFn: () => getResults<Conversation>('/conversations/'),
    enabled: useIsLoggedIn(),
    refetchInterval: POLL_MS,
  })

export const useRequests = () =>
  useQuery({
    queryKey: ['chat-requests'],
    queryFn: () => getResults<ChatRequest>('/chat-requests/pending/'),
    enabled: useIsLoggedIn(),
    refetchInterval: POLL_MS,
  })

// Only people you share a conversation with
export function useOnlineIds() {
  const { data } = useQuery({
    queryKey: ['presence'],
    queryFn: () =>
      getResults<{ user: { id: number }; is_online: boolean }>('/presence/online/'),
  })
  return data?.map(({ user }) => user.id) ?? []
}

export const useMessages = (conversationId: number) =>
  useInfiniteQuery({
    queryKey: ['conversations', conversationId, 'messages'],
    queryFn: async ({ pageParam }) => {
      const { data } = await api.get<{ next: string | null; results: Message[] }>(
        `/conversations/${conversationId}/messages/`,
        { params: { page: pageParam } },
      )
      return data
    },
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    // The API sends the newest first. A message that arrives between two page
    // loads pushes another onto the next page, so drop repeats.
    select: ({ pages }) =>
      [
        ...new Map(
          pages.flatMap(({ results }) => results).map((item) => [item.id, item]),
        ).values(),
      ].reverse(),
  })

export async function sendMessage(
  conversationId: number,
  { text, file }: { text: string; file?: File },
) {
  const data = new FormData()
  data.set('text', text)
  if (file) data.set('attachment', file)
  await api.post(`/conversations/${conversationId}/messages/`, data)
  // Not awaited, so the next message doesn't have to wait for the reload
  reload('conversations')
}

export async function deleteMessage(id: number) {
  await api.delete(`/messages/${id}/`)
  await reload('conversations')
}

export async function markRead(conversationId: number) {
  await api.post(`/conversations/${conversationId}/read/`)
  await reload('conversations', 'list')
}

export const requestChat = (receiverId: number) =>
  api.post('/chat-requests/', { receiver_id: receiverId })

export async function acceptRequest(id: number) {
  const { data } = await api.post<{ conversation_id: number }>(
    `/chat-requests/${id}/accept/`,
  )
  await Promise.all([reload('chat-requests'), reload('conversations', 'list')])
  return data.conversation_id
}

export async function declineRequest(id: number) {
  await api.post(`/chat-requests/${id}/reject/`)
  await reload('chat-requests')
}
