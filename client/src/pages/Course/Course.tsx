import { Trans, useTranslation } from 'react-i18next'
import { formatDuration } from '../../features/courses/format'
import LoadCourse from '../../features/courses/LoadCourse'
import Outline from '../../features/courses/Outline/Outline'
import Rating from '../../features/courses/Rating'
import Thumbnail from '../../features/courses/Thumbnail'
import { useProgress } from '../../features/learning/api'
import PersonLink from '../../features/profile/PersonLink'
import type { CourseDetail } from '../../types/course'
import styles from './Course.module.css'
import Enroll from './Enroll'
import MessageTeacher from './MessageTeacher'
import Reviews from './Reviews'

function Course() {
  return <LoadCourse>{(course) => <CoursePage course={course} />}</LoadCourse>
}

function CoursePage({ course }: { course: CourseDetail }) {
  const { t } = useTranslation()
  const { data: progress } = useProgress(course)
  const lessons = course.sections.flatMap((section) => section.lessons)
  const seconds = lessons.reduce(
    (total, lesson) => total + (lesson.duration_seconds ?? 0),
    0,
  )

  return (
    <article className={styles.page}>
      <header>
        {course.category && (
          <p className={styles.category}>{course.category.name}</p>
        )}
        <h1 className={styles.title}>
          <bdi>{course.title}</bdi>
        </h1>
        <p className={styles.muted}>
          <Trans
            i18nKey="course.by"
            components={{ teacher: <PersonLink person={course.teacher} /> }}
          />
        </p>
        <p className={styles.muted}>
          <Rating {...course} /> ·{' '}
          {t('count.student', { count: course.students_count })}
        </p>
        <MessageTeacher teacher={course.teacher} />
      </header>

      <aside aria-label={t('course.summary')} className={styles.summary}>
        <Thumbnail src={course.thumbnail} />
        <Enroll course={course} lessons={lessons} progress={progress} />
        <p className={styles.muted}>
          {t('count.lesson', { count: lessons.length })}
          {seconds > 0 && t('common.separator') + formatDuration(seconds)}
        </p>
      </aside>

      <div className={styles.sections}>
        {course.description && (
          <section className={styles.section}>
            <h2>{t('course.about')}</h2>
            <p className={styles.description}>
              <bdi>{course.description}</bdi>
            </p>
          </section>
        )}
        <section className={styles.section}>
          <h2>{t('course.inside')}</h2>
          <Outline
            course={course}
            completedIds={progress?.completed_lesson_ids}
          />
        </section>
        <section className={styles.section}>
          <h2>{t('course.reviews')}</h2>
          <Reviews course={course} />
        </section>
      </div>
    </article>
  )
}

export default Course
