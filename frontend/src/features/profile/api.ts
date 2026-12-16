import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { queryClient, store } from '../../store/store'
import type { Me, PublicProfile, Tag } from '../../types/profile'
import { sessionChanged } from '../auth/authSlice'

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await api.get<{ user: Me }>('/auth/me/')
      return data.user
    },
  })

export const useUserProfile = (id: string) =>
  useQuery({
    queryKey: ['users', id],
    queryFn: async () => {
      const { data } = await api.get<PublicProfile>(`/users/${id}/`)
      return data
    },
  })

export const useTags = (kind: 'interests' | 'skills') =>
  useQuery({
    queryKey: [kind],
    queryFn: async () => {
      const { data } = await api.get<Tag[]>(`/auth/${kind}/`)
      return data
    },
  })

export async function updateProfile(values: Record<string, unknown>) {
  const { data } = await api.patch<{ user: Me }>('/auth/me/', values)
  const { session } = store.getState().auth
  if (session?.user.id === data.user.id)
    store.dispatch(sessionChanged({ ...session, user: data.user }))
  // Everything, because courses, reviews and comments show this person's name
  await queryClient.invalidateQueries()
}

export async function uploadPhoto(file: File) {
  const data = new FormData()
  data.set('avatar', file)
  await api.post('/auth/me/avatar/', data)
  await queryClient.invalidateQueries({ queryKey: ['me'] })
}

export async function removePhoto() {
  await api.delete('/auth/me/avatar/')
  await queryClient.invalidateQueries({ queryKey: ['me'] })
}
