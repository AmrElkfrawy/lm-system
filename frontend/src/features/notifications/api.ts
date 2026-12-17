import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Notification } from '../../types/notification'
import { getResults, POLL_MS, reload } from '../messaging/api'

export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications'],
    queryFn: () => getResults<Notification>('/notifications/'),
    refetchInterval: POLL_MS,
  })

// Marks this one and all older ones as read
export async function markRead(id: number) {
  await api.post(`/notifications/${id}/read/`)
  await reload('notifications')
}
