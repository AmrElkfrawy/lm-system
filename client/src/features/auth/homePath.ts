import type { Role } from '../../types/auth'

// Admins work in Django admin, so they only get the public pages here
export const homePath: Record<Role, string> = {
  student: '/my-courses',
  teacher: '/teach',
  admin: '/',
}
