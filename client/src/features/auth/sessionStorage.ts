import type { Session } from '../../types/auth'

export const SESSION_KEY = 'session'

// Only says who is logged in. The access token stays in memory, and the refresh
// token is in a cookie that scripts can't read.
export function readSession(): Session | null {
  try {
    const user = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')?.user
    return user?.role ? { user } : null
  } catch {
    return null
  }
}

export function writeSession(session: Session | null) {
  try {
    if (session)
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user: session.user }))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage is blocked: the session lasts until reload
  }
}
