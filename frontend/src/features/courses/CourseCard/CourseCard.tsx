import { Link } from 'react-router'
import type { Course } from '../../../types/course'
import { formatName, formatPrice } from '../format'
import Rating from '../Rating'
import Thumbnail from '../Thumbnail'
import styles from './CourseCard.module.css'

function CourseCard({ course }: { course: Course }) {
  return (
    <article className={styles.card}>
      <Thumbnail src={course.thumbnail} />
      <h2 className={styles.title}>
        <Link to={`/courses/${course.id}`}>{course.title}</Link>
      </h2>
      <p className={styles.meta}>{formatName(course.teacher)}</p>
      <p className={styles.meta}>
        <Rating {...course} />
      </p>
      <p className={styles.price}>{formatPrice(course)}</p>
    </article>
  )
}

export default CourseCard
