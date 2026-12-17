import { Navigate, Outlet, useLocation } from 'react-router'
import { useAppSelector } from '../../store/store'

// Also what moves people on after they log in or register
function RequireGuest() {
  const user = useAppSelector((state) => state.auth.session?.user)
  const { state } = useLocation()

  if (user) return <Navigate to={state?.from ?? '/'} replace />
  return <Outlet />
}

export default RequireGuest
