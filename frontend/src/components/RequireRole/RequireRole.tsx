import { Navigate, Outlet, useLocation } from 'react-router'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'
import type { Role } from '../../types/auth'

// Decides what to show. The API is what protects the data.
function RequireRole({ role }: { role: Role }) {
  const user = useAppSelector((state) => state.auth.session?.user)
  const loggedOut = useAppSelector((state) => state.auth.loggedOut)
  const location = useLocation()

  if (!user) {
    // Logging in brings people back here, unless they logged out here themselves
    const state = loggedOut ? undefined : { from: location }
    return <Navigate to="/login" replace state={state} />
  }
  if (user.role !== role) return <Navigate to={homePath[user.role]} replace />
  return <Outlet />
}

export default RequireRole
