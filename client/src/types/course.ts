export type Person = { id: number; first_name: string; last_name: string }

export type Category = { id: number; name: string; slug: string }

export type Course = {
  id: number
  title: string
  description: string
  teacher: Person
  category: Category | null
  thumbnail: string | null
  price: string
  is_free: boolean
  status: 'draft' | 'published'
  average_rating: number | null
  reviews_count: number
  students_count: number
}

export type TeachingStats = {
  students: number
  earnings: number
  // The last 12 months, oldest first. A month is its first day, such as 2026-12-01
  months: { month: string; students: number; earnings: number }[]
}

export type Lesson = {
  id: number
  title: string
  caption: string
  content_type: 'video' | 'pdf'
  duration_seconds: number | null
  order: number
  is_free: boolean
  is_locked: boolean
  // Null when the lesson is locked or has no file
  content_url: string | null
}

export type Section = {
  id: number
  title: string
  order: number
  lessons: Lesson[]
}

export type CourseDetail = Course & {
  sections: Section[]
  is_enrolled: boolean
}

export type EnrolledCourse = Course & {
  total_lessons: number
  completed_lessons: number
  // The first lesson not completed yet. Null when none is left
  next_lesson_id: number | null
}

export type Progress = {
  total_lessons: number
  completed_lessons: number
  completed_lesson_ids: number[]
}

export type Comment = {
  id: number
  lesson: number
  author: Person
  body: string
  replies: Comment[]
  created_at: string
}

export type ReviewReply = {
  id: number
  author: Person
  body: string
  created_at: string
}

export type Review = {
  id: number
  student: Person & { avatar: string }
  rating: number
  comment: string
  replies: ReviewReply[]
  created_at: string
}

export type Page<T> = { count: number; results: T[] }
