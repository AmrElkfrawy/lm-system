import type { Session } from '../../types/auth'

export const SESSION_KEY = 'session'

// shortcut: tokens in localStorage can be stolen by an injected script, move to an httpOnly cookie before real users
export function readSession(): Session | null {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')
    return session?.tokens?.refresh && session.user?.role ? session : null
  } catch {
    return null
  }
}

export function writeSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage is blocked: the session lasts until reload
  }
}
