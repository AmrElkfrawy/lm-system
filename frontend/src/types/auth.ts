export type Role = 'student' | 'teacher' | 'admin'

export type User = {
  id: number
  email: string
  first_name: string
  last_name: string
  role: Role
}

// The body returned by /api/auth/login/ and /api/auth/register/
export type Session = {
  tokens: { access: string; refresh: string }
  user: User
}
