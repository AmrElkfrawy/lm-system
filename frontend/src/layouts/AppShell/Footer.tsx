import styles from './Footer.module.css'

// shortcut: these pages don't exist yet, give each link an address once its page does
const links = ['About', 'Help', 'Contact', 'Terms', 'Privacy']

function Footer() {
  return (
    <footer className={styles.footer}>
      <p>© {new Date().getFullYear()} Learnloom</p>
      <ul className={styles.links}>
        {links.map((label) => (
          <li key={label}>
            <a>{label}</a>
          </li>
        ))}
      </ul>
    </footer>
  )
}

export default Footer
