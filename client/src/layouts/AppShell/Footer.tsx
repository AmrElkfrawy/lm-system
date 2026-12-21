import { useTranslation } from 'react-i18next'
import styles from './Footer.module.css'

// shortcut: these pages don't exist yet, give each link an address once its page does
const links = ['about', 'help', 'contact', 'terms', 'privacy'] as const

function Footer() {
  const { t } = useTranslation()
  return (
    <footer className={styles.footer}>
      <p>© {new Date().getFullYear()} Learnloom</p>
      <ul className={styles.links}>
        {links.map((link) => (
          <li key={link}>
            <a>{t(`shell.footer.${link}`)}</a>
          </li>
        ))}
      </ul>
    </footer>
  )
}

export default Footer
