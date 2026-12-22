import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { useLocation, useParams } from 'react-router'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import Message from '../../components/Message/Message'
import CourseCard from '../../features/courses/CourseCard/CourseCard'
import { formatName } from '../../features/courses/format'
import { useUserProfile } from '../../features/profile/api'
import styles from './UserProfile.module.css'

// What other people see of a user. Your own details are under Profile in the menu.
function UserProfile() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const location = useLocation()
  const { data: user, error, refetch } = useUserProfile(id)
  const status = isAxiosError(error) ? error.response?.status : undefined

  if (status === 404)
    return (
      <Message
        title={t('profile.unavailable')}
        text={t('profile.left')}
      />
    )
  // Only teachers can be seen without an account
  if (status === 401)
    return (
      <Message title={t('profile.logInToSee')}>
        <ButtonLink to="/login" state={{ from: location }}>
          {t('common.logIn')}
        </ButtonLink>
      </Message>
    )
  if (error && !user)
    return (
      <Message role="alert" title={t('profile.loadError')}>
        <Button onClick={() => refetch()}>{t('common.tryAgain')}</Button>
      </Message>
    )
  if (!user) return <p role="status">{t('profile.loading')}</p>

  const isStudent = user.role === 'student'
  return (
    <article className={styles.page}>
      <header className={styles.person}>
        <img src={user.avatar} alt="" className={styles.avatar} />
        <h1>{formatName(user)}</h1>
        <p className={styles.muted}>{t(`profile.${user.role}`)}</p>
        {user.bio && (
          <section className={styles.about}>
            <h2>{t('profile.about')}</h2>
            <p>
              <bdi>{user.bio}</bdi>
            </p>
          </section>
        )}
      </header>

      <section className={styles.courses}>
        <h2>{isStudent ? t('profile.enrolled') : t('common.courses')}</h2>
        {user.courses.length === 0 && (
          <p className={styles.muted}>
            {isStudent ? t('profile.notEnrolled') : t('profile.noCourses')}
          </p>
        )}
        <ul className={styles.grid}>
          {user.courses.map((course) => (
            <li key={course.id}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}

export default UserProfile
