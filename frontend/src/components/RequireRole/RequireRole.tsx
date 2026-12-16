import { Navigate, Outlet, useLocation } from 'react-router'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'
import type { Role } from '../../types/auth'

// Decides what to show. The API is what protects the data.
function RequireRole({ role }: { role: Role }) {
  const user = useAppSelector((state) => state.auth.session?.user)
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (user.role !== role) return <Navigate to={homePath[user.role]} replace />
  return <Outlet />
}

export default RequireRole
