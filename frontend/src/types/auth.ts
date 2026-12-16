export type Role = 'student' | 'teacher' | 'admin'

export type User = {
  id: number
  email: string
  first_name: string
  last_name: string
  role: Role
  profile?: { avatar: string }
}

// The body returned by /api/auth/login/ and /api/auth/register/.
// Tokens are missing after a reload, until the first API call fetches one.
export type Session = {
  tokens?: { access: string }
  user: User
}
