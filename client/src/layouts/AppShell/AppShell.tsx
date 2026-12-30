import { ArrowRight, Globe } from 'lucide-react'
import { Suspense, useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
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
import { homePath } from '../../features/auth/homePath'
import {
  useLiveMessages,
  useMessagesLink,
} from '../../features/messaging/useLiveMessages'
import { LANGUAGES, saveLanguage, type Language } from '../../i18n'
import { useAppSelector } from '../../store/store'
import AccountMenu from './AccountMenu'
import styles from './AppShell.module.css'
import Footer from './Footer'
import NotificationBell from './NotificationBell'

// end: false also marks the link as current on the pages below it
type NavItem = { to: string; label: string; end?: boolean }

function onScroll(update: () => void) {
  window.addEventListener('scroll', update, { passive: true })
  return () => window.removeEventListener('scroll', update)
}

// Wraps every page, so the menu depends on who is logged in and not on the page
function AppShell() {
  const user = useAppSelector((state) => state.auth.session?.user)
  const { pathname } = useLocation()
  const page = useSearchParams()[0].get('page')
  const navigationType = useNavigationType()
  const { t, i18n } = useTranslation()
  const isScrolled = useSyncExternalStore(onScroll, () => window.scrollY > 0)
  useLiveMessages()

  const messages = useMessagesLink(
    user?.role === 'teacher' ? '/teach/messages' : '/messages',
  )
  let links: NavItem[] = [{ to: '/courses', label: t('common.courses') }]
  if (user?.role === 'student')
    links = [
      ...links,
      { to: homePath.student, label: t('common.myCourses') },
      messages,
    ]
  if (user?.role === 'teacher')
    links = [
      { to: homePath.teacher, label: t('common.dashboard') },
      messages,
      { to: '/courses', label: t('common.browseCourses') },
    ]

  // New pages open at the top. Back and forward keep the browser's own position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, page, navigationType])

  return (
    <div className={styles.layout}>
      <header className={styles.header} data-scrolled={isScrolled}>
        <Link to="/" className={styles.brand}>
          <img src="/favicon.svg" width="32" height="32" alt="" />
          <span>
            Learn<span className={styles.loom}>loom</span>
          </span>
        </Link>
        <nav aria-label={t('shell.main')} className={styles.nav}>
          {links.map(({ to, label, end = true }) => (
            <NavLink key={to} to={to} end={end} className={styles.navLink}>
              {label}
            </NavLink>
          ))}
          {!user && (
            <NavLink to="/login" className={`${styles.navLink} ${styles.logIn}`}>
              {t('common.logIn')}
            </NavLink>
          )}
        </nav>
        <div className={styles.actions}>
          <label className={styles.language}>
            <Globe size={20} aria-hidden />
            <select
              aria-label={t('shell.language')}
              value={i18n.resolvedLanguage}
              onChange={(event) => saveLanguage(event.target.value as Language)}
            >
              {Object.entries(LANGUAGES).map(([code, name]) => (
                <option key={code} value={code} lang={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {user ? (
            <>
              {/* Admins have no pages of their own here */}
              {user.role !== 'admin' && <NotificationBell user={user} />}
              <AccountMenu user={user} />
              <Button variant="secondary" onClick={logOut}>
                {t('common.logOut')}
              </Button>
            </>
          ) : (
            <ButtonLink to="/register">
              {t('shell.getStarted')}
              <ArrowRight size={18} aria-hidden className={styles.arrow} />
            </ButtonLink>
          )}
        </div>
      </header>
      <main className={styles.main}>
        <Suspense fallback={<p role="status">{t('common.loading')}</p>}>
          <Outlet />
        </Suspense>
      </main>
      {/* Messages fill the window, so a footer would make the page scroll too */}
      {!pathname.includes('/messages') && <Footer />}
    </div>
  )
}

export default AppShell
