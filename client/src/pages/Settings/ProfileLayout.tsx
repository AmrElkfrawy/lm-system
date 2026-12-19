import { NavLink, Outlet } from 'react-router'
import styles from './ProfileLayout.module.css'

function ProfileLayout() {
  return (
    <div className={styles.layout}>
      <nav aria-label="Profile" className={styles.nav}>
        <NavLink to="." end>
          Edit profile
        </NavLink>
        <NavLink to="password">Change password</NavLink>
        <NavLink to="deactivate">Deactivate account</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}

export default ProfileLayout
