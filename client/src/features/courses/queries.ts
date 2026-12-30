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

async function get<T>(
  url: string,
  params?: Record<string, string>,
  signal?: AbortSignal,
) {
  const { data } = await api.get<T>(url, { params, signal })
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

// Course titles to suggest while someone types in the search box
export function useCourseTitles(
  title: string,
  { category, is_free }: Record<string, string>,
  enabled: boolean,
) {
  const params = {
    title__icontains: title,
    page_size: '6',
    // Only suggest courses that the chosen filters would show
    ...(category && { category }),
    ...(is_free && { is_free }),
  }
  return useQuery({
    queryKey: ['courses', 'titles', params],
    // The signal cancels a request that newer typing made useless
    queryFn: ({ signal }) => get<Page<Course>>('/courses/', params, signal),
    // Two courses can share a title
    select: ({ results }) => [...new Set(results.map((course) => course.title))],
    placeholderData: keepPreviousData,
    enabled,
  })
}

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories/'),
  })

export const useCourse = (id: string, refetchInterval?: number) =>
  useQuery({
    queryKey: ['courses', id],
    queryFn: () => get<CourseDetail>(`/courses/${id}/`),
    refetchInterval,
  })

export const useReviews = (courseId: string) =>
  useQuery({
    queryKey: ['courses', courseId, 'reviews'],
    queryFn: () => get<Review[]>(`/courses/${courseId}/reviews/`),
  })
