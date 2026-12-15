import ButtonLink from '../../components/ButtonLink/ButtonLink'
import styles from './NotFound.module.css'

function NotFound() {
  return (
    <section className={styles.notFound}>
      <h1>This page doesn’t exist yet</h1>
      <p>The link may be wrong, or the page is still being built.</p>
      <ButtonLink to="/">Back to home</ButtonLink>
    </section>
  )
}

export default NotFound
