import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import { formatPrice } from '../../../features/courses/format'
import Rating from '../../../features/courses/Rating'
import Thumbnail from '../../../features/courses/Thumbnail'
import { useTeachingCourses } from '../../../features/teaching/api'
import Stats from '../../../features/teaching/Stats/Stats'
import StatusBadge from '../../../features/teaching/StatusBadge/StatusBadge'
import styles from './Dashboard.module.css'

function Dashboard() {
  const { t } = useTranslation()
  const { data: courses, isError, refetch } = useTeachingCourses()

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <h1>{t('common.yourCourses')}</h1>
        <ButtonLink to="/teach/courses/new">{t('common.newCourse')}</ButtonLink>
      </div>

      {courses?.length ? <Stats /> : null}

      {isError ? (
        <Message role="alert" title={t('myCourses.loadError')}>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.tryAgain')}
          </Button>
        </Message>
      ) : !courses ? (
        <p role="status">{t('myCourses.loading')}</p>
      ) : courses.length === 0 ? (
        <Message
          title={t('teach.none')}
          text={t('teach.noneText')}
        />
      ) : (
        <ul className={styles.list}>
          {courses.map((course) => (
            <li key={course.id} className={styles.course}>
              <Thumbnail src={course.thumbnail} />
              <div>
                <div className={styles.name}>
                  <Link to={`/teach/courses/${course.id}`}>
                    <bdi>{course.title}</bdi>
                  </Link>
                  <StatusBadge status={course.status} />
                </div>
                <p className={styles.meta}>
                  <span>{formatPrice(course)}</span>
                  <span>
                    {t('count.student', { count: course.students_count })}
                  </span>
                  <Rating {...course} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Dashboard
