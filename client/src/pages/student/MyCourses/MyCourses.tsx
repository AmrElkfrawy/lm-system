import { useTranslation } from 'react-i18next'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import ProgressBar from '../../../components/ProgressBar/ProgressBar'
import CourseCard from '../../../features/courses/CourseCard/CourseCard'
import { useMyCourses } from '../../../features/learning/api'
import type { EnrolledCourse } from '../../../types/course'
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
                  <Progress course={course} />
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

function Progress({ course }: { course: EnrolledCourse }) {
  const { t } = useTranslation()
  const { id, title, completed_lessons, total_lessons, next_lesson_id } = course
  const step = completed_lessons > 0 ? 'continue' : 'start'
  return (
    <div className={styles.progress}>
      <ProgressBar done={completed_lessons} total={total_lessons} />
      {next_lesson_id && (
        <ButtonLink
          to={`/courses/${id}/lessons/${next_lesson_id}`}
          variant="secondary"
          aria-label={t(`myCourses.${step}Name`, { title })}
        >
          {t(`myCourses.${step}`)}
        </ButtonLink>
      )}
    </div>
  )
}

export default MyCourses
