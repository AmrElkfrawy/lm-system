import { Navigate, Outlet, useLocation } from 'react-router'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'

// Also what moves people on after they log in or register
function RequireGuest() {
  const user = useAppSelector((state) => state.auth.session?.user)
  const { state } = useLocation()

  if (user) return <Navigate to={state?.from ?? homePath[user.role]} replace />
  return <Outlet />
}

export default RequireGuest
