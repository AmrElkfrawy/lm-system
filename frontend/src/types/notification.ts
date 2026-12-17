import type { Person } from './course'

export type Notification = {
  id: number
  kind: 'enrollment' | 'review' | 'review_reply' | 'comment' | 'comment_reply'
  actor: Person
  course: number
  course_title: string
  // Null unless it happened under a lesson
  lesson: number | null
  lesson_title: string | null
  is_read: boolean
  created_at: string
}
