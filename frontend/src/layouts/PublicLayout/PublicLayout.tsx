import { Link, Outlet } from 'react-router'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle'
import styles from './PublicLayout.module.css'

function PublicLayout() {
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <img src="/favicon.svg" width="28" height="28" alt="" />
          Learnloom
        </Link>
        <div className={styles.actions}>
          <ThemeToggle />
          <nav aria-label="Account">
            <ButtonLink to="/login" variant="secondary">
              Log in
            </ButtonLink>
          </nav>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}

export default PublicLayout
