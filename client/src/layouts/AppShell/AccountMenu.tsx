import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { formatName } from '../../features/courses/format'
import { useMe } from '../../features/profile/api'
import type { User } from '../../types/auth'
import styles from './AccountMenu.module.css'

function AccountMenu({ user }: { user: User }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  // The saved login is shown at once, then replaced by the latest name and photo
  const { data: me = user } = useMe()
  const area = user.role === 'teacher' ? '/teach' : ''
  const close = () => setIsOpen(false)

  useEffect(() => {
    if (!isOpen) return
    function closeOutside({ target }: Event) {
      if (!menu.current?.contains(target as Node)) setIsOpen(false)
    }
    function closeOnEscape({ key }: KeyboardEvent) {
      if (key !== 'Escape') return
      setIsOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  return (
    <div ref={menu} className={styles.menu}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={t('shell.account', { name: formatName(me) })}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {me.profile && <img src={me.profile.avatar} alt="" />}
        <span className={styles.name}>{formatName(me)}</span>
        <ChevronDown size={18} aria-hidden className={styles.arrow} />
      </button>
      {isOpen && (
        <ul className={styles.list}>
          <li>
            <NavLink to={`${area}/profile`} onClick={close}>
              {t('shell.profile')}
            </NavLink>
          </li>
          <li>
            <NavLink to={`${area}/settings`} onClick={close}>
              {t('shell.settings')}
            </NavLink>
          </li>
        </ul>
      )}
    </div>
  )
}

export default AccountMenu
