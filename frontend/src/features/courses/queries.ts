import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type {
  Category,
  Course,
  CourseDetail,
  Page,
  Review,
} from '../../types/course'

export const PAGE_SIZE = 12

async function get<T>(url: string, params?: Record<string, string>) {
  const { data } = await api.get<T>(url, { params })
  return data
}

export const useCourses = (filters: Record<string, string>) =>
  useQuery({
    queryKey: ['courses', 'list', filters],
    queryFn: () =>
      get<Page<Course>>('/courses/', {
        ...filters,
        page_size: String(PAGE_SIZE),
      }),
    // Keep the old results on screen while the next ones load
    placeholderData: keepPreviousData,
  })

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories/'),
  })

export const useCourse = (id: string) =>
  useQuery({
    queryKey: ['courses', id],
    queryFn: () => get<CourseDetail>(`/courses/${id}/`),
  })

export const useReviews = (courseId: string) =>
  useQuery({
    queryKey: ['courses', courseId, 'reviews'],
    queryFn: () => get<Review[]>(`/courses/${courseId}/reviews/`),
  })
