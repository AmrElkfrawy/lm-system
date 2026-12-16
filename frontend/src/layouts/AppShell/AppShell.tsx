import { Suspense, useEffect } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle'
import { sessionChanged } from '../../features/auth/authSlice'
import { useAppDispatch, useAppSelector } from '../../store/store'
import styles from './AppShell.module.css'

type AppShellProps = {
  home: string
  area?: string
  links: { to: string; label: string }[]
}

function AppShell({ home, area, links }: AppShellProps) {
  const isLoggedIn = useAppSelector((state) => state.auth.session !== null)
  const dispatch = useAppDispatch()
  const { pathname } = useLocation()
  const page = useSearchParams()[0].get('page')
  const navigationType = useNavigationType()

  // New pages open at the top. Back and forward keep the browser's own position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, page, navigationType])

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Link to={home} className={styles.brand}>
          <img src="/favicon.svg" width="28" height="28" alt="" />
          Learnloom
          {area && <span className={styles.area}>{area}</span>}
        </Link>
        {links.length > 0 && (
          <nav aria-label="Main" className={styles.nav}>
            {links.map(({ to, label }) => (
              <NavLink key={to} to={to} end className={styles.navLink}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className={styles.actions}>
          <ThemeToggle />
          {isLoggedIn ? (
            <Button
              variant="secondary"
              onClick={() => dispatch(sessionChanged(null))}
            >
              Log out
            </Button>
          ) : (
            <ButtonLink to="/login" variant="secondary">
              Log in
            </ButtonLink>
          )}
        </div>
      </header>
      <main className={styles.main}>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

export default AppShell
