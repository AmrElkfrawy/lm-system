import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { queryClient } from '../../store/store'
import type {
  Comment,
  Course,
  CourseDetail,
  EnrolledCourse,
  Progress,
} from '../../types/course'

const reload = (...queryKey: unknown[]) =>
  queryClient.invalidateQueries({ queryKey })

export const useMyCourses = () =>
  useQuery({
    queryKey: ['courses', 'mine'],
    queryFn: async () => {
      const { data } = await api.get<{ results: EnrolledCourse[] }>('/me/courses/')
      return data.results
    },
  })

export const useProgress = ({ id, is_enrolled }: CourseDetail) =>
  useQuery({
    queryKey: ['courses', String(id), 'progress'],
    queryFn: async () => {
      const { data } = await api.get<Progress>(`/courses/${id}/progress/`)
      return data
    },
    // The API answers 403 to anyone else
    enabled: is_enrolled,
  })

export async function enroll({ id, is_free }: Course) {
  try {
    if (is_free) await api.post(`/courses/${id}/enroll/`)
    else {
      const { data } = await api.post<{ checkout_url: string }>(
        `/courses/${id}/purchase/`,
      )
      // Stripe's payment page. It sends them back to the course after paying.
      window.location.assign(data.checkout_url)
    }
  } finally {
    // Also after an error, which can mean they enrolled in another tab
    await reload('courses')
  }
}

export async function setLessonDone(
  courseId: number,
  lessonId: number,
  isDone: boolean,
) {
  await api.post(`/lessons/${lessonId}/${isDone ? 'complete' : 'incomplete'}/`)
  // Even though My courses isn't open, so its Continue button is right when they go back
  queryClient.invalidateQueries({ queryKey: ['courses', 'mine'], refetchType: 'all' })
  await reload('courses', String(courseId), 'progress')
}

export async function saveReview(
  courseId: number,
  values: { rating: string; comment: string },
  reviewId?: number,
) {
  if (reviewId) await api.patch(`/reviews/${reviewId}/`, values)
  else await api.post(`/courses/${courseId}/reviews/`, values)
  await reload('courses')
}

export async function deleteReview(id: number) {
  await api.delete(`/reviews/${id}/`)
  await reload('courses')
}

export async function addReviewReply(reviewId: number, body: string) {
  await api.post(`/reviews/${reviewId}/replies/`, { body })
  await reload('courses')
}

export async function deleteReviewReply(id: number) {
  await api.delete(`/review-replies/${id}/`)
  await reload('courses')
}

export const useComments = (lessonId: number) =>
  useQuery({
    queryKey: ['comments', lessonId],
    queryFn: async () => {
      const { data } = await api.get<Comment[]>(`/lessons/${lessonId}/comments/`)
      return data
    },
  })

export async function addComment(lessonId: number, body: string, parent?: number) {
  await api.post(`/lessons/${lessonId}/comments/`, { body, parent })
  await reload('comments', lessonId)
}

export async function editComment({ id, lesson }: Comment, body: string) {
  await api.patch(`/comments/${id}/`, { body })
  await reload('comments', lesson)
}

export async function deleteComment({ id, lesson }: Comment) {
  await api.delete(`/comments/${id}/`)
  await reload('comments', lesson)
}
