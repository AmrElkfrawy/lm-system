import { Suspense, useEffect } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router'
import { logOut } from '../../api/client'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import { useLiveMessages } from '../../features/messaging/useLiveMessages'
import { useAppSelector } from '../../store/store'
import AccountMenu from './AccountMenu'
import styles from './AppShell.module.css'
import Footer from './Footer'

// end: false also marks the link as current on the pages below it
export type NavItem = { to: string; label: string; end?: boolean }

type AppShellProps = { home: string; area?: string; links: NavItem[] }

function AppShell({ home, area, links }: AppShellProps) {
  const user = useAppSelector((state) => state.auth.session?.user)
  const { pathname } = useLocation()
  const page = useSearchParams()[0].get('page')
  const navigationType = useNavigationType()
  useLiveMessages()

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
            {links.map(({ to, label, end = true }) => (
              <NavLink key={to} to={to} end={end} className={styles.navLink}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className={styles.actions}>
          {user ? (
            <>
              <AccountMenu user={user} />
              <Button variant="secondary" onClick={logOut}>
                Log out
              </Button>
            </>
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
      {/* Messages fill the window, so a footer would make the page scroll too */}
      {!pathname.includes('/messages') && <Footer />}
    </div>
  )
}

export default AppShell
