import { useTranslation } from 'react-i18next'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import styles from './NotFound.module.css'

function NotFound() {
  const { t } = useTranslation()
  return (
    <section className={styles.notFound}>
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.text')}</p>
      <ButtonLink to="/">{t('notFound.home')}</ButtonLink>
    </section>
  )
}

export default NotFound
