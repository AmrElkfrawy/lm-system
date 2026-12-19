import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Notification } from '../../types/notification'
import { getResults, reload } from '../messaging/api'

// The chat socket says when there is a new one (see useLiveMessages)
export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications'],
    queryFn: () => getResults<Notification>('/notifications/'),
  })

// Marks this one and all older ones as read
export async function markRead(id: number) {
  await api.post(`/notifications/${id}/read/`)
  await reload('notifications')
}
