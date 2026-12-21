import { useTranslation } from 'react-i18next'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import ProgressBar from '../../../components/ProgressBar/ProgressBar'
import CourseCard from '../../../features/courses/CourseCard/CourseCard'
import { useMyCourses } from '../../../features/learning/api'
import styles from './MyCourses.module.css'

function MyCourses() {
  const { t } = useTranslation()
  const { data: courses, isError, refetch } = useMyCourses()

  return (
    <section className={styles.page}>
      <h1>{t('common.myCourses')}</h1>

      {isError && !courses ? (
        <Message role="alert" title={t('myCourses.loadError')}>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.tryAgain')}
          </Button>
        </Message>
      ) : !courses ? (
        <p role="status">{t('myCourses.loading')}</p>
      ) : courses.length === 0 ? (
        <Message
          title={t('myCourses.none')}
          text={t('myCourses.noneText')}
        >
          <ButtonLink to="/courses">{t('common.browseCourses')}</ButtonLink>
        </Message>
      ) : (
        <ul className={styles.grid}>
          {courses.map((course) => (
            <li key={course.id}>
              <CourseCard course={course}>
                {course.status === 'published' ? (
                  <ProgressBar
                    label={t('common.progress', {
                      done: course.completed_lessons,
                      total: course.total_lessons,
                    })}
                    value={course.completed_lessons}
                    max={course.total_lessons}
                  />
                ) : (
                  <p className={styles.note}>{t('myCourses.unpublished')}</p>
                )}
              </CourseCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default MyCourses
