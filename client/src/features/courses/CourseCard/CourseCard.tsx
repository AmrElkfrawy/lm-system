import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { Course } from '../../../types/course'
import { formatName, formatPrice } from '../format'
import Rating from '../Rating'
import Thumbnail from '../Thumbnail'
import styles from './CourseCard.module.css'

// Shows the price, unless there is something else to say about the course
function CourseCard({
  course,
  glow = false,
  children,
}: {
  course: Course
  glow?: boolean
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <article className={glow ? styles.glow : styles.card}>
      <Thumbnail src={course.thumbnail} />
      <h2 className={styles.title}>
        {/* Students can stay enrolled in a course its teacher unpublished */}
        {course.status === 'published' ? (
          <Link to={`/courses/${course.id}`}>{course.title}</Link>
        ) : (
          course.title
        )}
      </h2>
      <p className={styles.meta}>{formatName(course.teacher)}</p>
      <div className={styles.end}>
        <p className={styles.meta}>
          <Rating {...course} /> · {t('count.student', { count: course.students_count })}
        </p>
        {children ?? <p className={styles.price}>{formatPrice(course)}</p>}
      </div>
    </article>
  )
}

export default CourseCard
