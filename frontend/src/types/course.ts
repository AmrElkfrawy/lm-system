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
}

export type Lesson = {
  id: number
  title: string
  caption: string
  content_type: 'video' | 'pdf'
  duration_seconds: number | null
  order: number
  is_free: boolean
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

export type Review = {
  id: number
  student: Person
  rating: number
  comment: string
  created_at: string
}

export type Page<T> = { count: number; results: T[] }
