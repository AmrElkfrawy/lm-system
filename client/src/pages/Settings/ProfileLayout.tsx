import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router'
import styles from './ProfileLayout.module.css'

function ProfileLayout() {
  const { t } = useTranslation()
  return (
    <div className={styles.layout}>
      <nav aria-label={t('settings.nav')} className={styles.nav}>
        <NavLink to="." end>
          {t('settings.editProfile')}
        </NavLink>
        <NavLink to="password">{t('settings.changePassword')}</NavLink>
        <NavLink to="deactivate">{t('settings.deactivate')}</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}

export default ProfileLayout
