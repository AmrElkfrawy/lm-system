import type { Role, User } from './auth'
import type { Course, Person } from './course'

export type Tag = { id: number; name: string }

type SharedProfile = { bio: string; avatar: string }

export type StudentProfile = SharedProfile & {
  education_level: string
  learning_goal: string
  interests: Tag[]
}

export type TeacherProfile = SharedProfile & {
  headline: string
  years_of_experience: number
  website: string
  linkedin: string
  is_verified: boolean
  skills: Tag[]
}

// What the API shows about anyone
export type PublicProfile = Person & {
  role: Role
  avatar: string
  bio: string
  courses: Course[]
}

export type Me =
  | (User & { role: 'student'; profile: StudentProfile })
  | (User & { role: 'teacher'; profile: TeacherProfile })
