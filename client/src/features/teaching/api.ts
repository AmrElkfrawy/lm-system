import { useQuery } from '@tanstack/react-query'
import type { AxiosRequestConfig } from 'axios'
import { api } from '../../api/client'
import { queryClient } from '../../store/store'
import type { Course, TeachingStats } from '../../types/course'

export const useTeachingCourses = () =>
  useQuery({
    queryKey: ['courses', 'teaching'],
    queryFn: async () => {
      const { data } = await api.get<{ results: Course[] }>('/me/teaching/')
      return data.results
    },
  })

export const useTeachingStats = () =>
  useQuery({
    queryKey: ['courses', 'teaching', 'stats'],
    queryFn: async () => (await api.get<TeachingStats>('/me/teaching/stats/')).data,
  })

type Values = Record<string, string | boolean | File | undefined>

// The API takes files as form data, so every value goes as text or a file
function toFormData(values: Values) {
  const data = new FormData()
  for (const [name, value] of Object.entries(values))
    if (value !== undefined)
      data.set(name, value instanceof File ? value : String(value))
  return data
}

async function send(config: AxiosRequestConfig) {
  const { data } = await api(config)
  // Wait for the reload, so the page is up to date when the form closes
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
  return data
}

export const createCourse = (values: Values): Promise<{ id: number }> =>
  send({ method: 'post', url: '/courses/', data: toFormData(values) })

export const updateCourse = (id: number, values: Values) =>
  send({ method: 'patch', url: `/courses/${id}/`, data: toFormData(values) })

export async function deleteCourse(id: number) {
  await api.delete(`/courses/${id}/`)
  queryClient.removeQueries({ queryKey: ['courses', 'teaching'] })
  // Reload the rest later: the open editor would ask for the deleted course now
  queryClient.invalidateQueries({ queryKey: ['courses'], refetchType: 'none' })
}

export const createSection = (courseId: number, title: string, order: number) =>
  send({
    method: 'post',
    url: `/courses/${courseId}/sections/`,
    data: { title, order },
  })

export const renameSection = (id: number, title: string) =>
  send({ method: 'patch', url: `/sections/${id}/`, data: { title } })

export const deleteSection = (id: number) =>
  send({ method: 'delete', url: `/sections/${id}/` })

export const saveLesson = (
  target: { sectionId: number } | { lessonId: number },
  values: Values,
  config: Pick<AxiosRequestConfig, 'signal' | 'onUploadProgress'>,
) =>
  send({
    ...config,
    ...('lessonId' in target
      ? { method: 'patch', url: `/lessons/${target.lessonId}/` }
      : { method: 'post', url: `/sections/${target.sectionId}/lessons/` }),
    data: toFormData(values),
  })

export const deleteLesson = (id: number) =>
  send({ method: 'delete', url: `/lessons/${id}/` })

export async function saveOrder(
  kind: 'sections' | 'lessons',
  changes: { id: number; order: number }[],
) {
  try {
    for (const { id, order } of changes)
      await api.patch(`/${kind}/${id}/`, { order })
  } finally {
    // Also after an error: some of the changes may be saved
    await queryClient.invalidateQueries({ queryKey: ['courses'] })
  }
}
