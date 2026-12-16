import { isAxiosError } from 'axios'
import { useParams } from 'react-router'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import {
  formatCount,
  formatDuration,
  formatName,
  formatPrice,
} from '../../features/courses/format'
import { useCourse } from '../../features/courses/queries'
import Rating from '../../features/courses/Rating'
import Thumbnail from '../../features/courses/Thumbnail'
import NotFound from '../NotFound/NotFound'
import styles from './Course.module.css'
import Outline from './Outline'
import Reviews from './Reviews'

function Course() {
  const { id = '' } = useParams()
  return /^\d+$/.test(id) ? <CoursePage id={id} /> : <NotFound />
}

function CoursePage({ id }: { id: string }) {
  const { data: course, error, refetch } = useCourse(id)

  if (isAxiosError(error) && error.response?.status === 404) return <NotFound />
  if (error)
    return (
      <Message role="alert" title="We couldn’t load this course">
        <Button onClick={() => refetch()}>Try again</Button>
      </Message>
    )
  if (!course) return <p role="status">Loading course…</p>

  const lessons = course.sections.flatMap((section) => section.lessons)
  const seconds = lessons.reduce(
    (total, lesson) => total + (lesson.duration_seconds ?? 0),
    0,
  )

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <div>
          {course.category && (
            <p className={styles.muted}>{course.category.name}</p>
          )}
          <h1 className={styles.title}>{course.title}</h1>
          <p className={styles.muted}>By {formatName(course.teacher)}</p>
          <p className={styles.muted}>
            <Rating {...course} />
          </p>
        </div>
        <aside className={styles.summary} aria-label="Course summary">
          <Thumbnail src={course.thumbnail} />
          <p className={styles.price}>
            {course.is_enrolled ? 'You’re enrolled' : formatPrice(course)}
          </p>
          <p className={styles.muted}>
            {formatCount(lessons.length, 'lesson')}
            {seconds > 0 && `, ${formatDuration(seconds)}`}
          </p>
        </aside>
      </header>

      {course.description && (
        <section className={styles.section}>
          <h2>About this course</h2>
          <p className={styles.description}>{course.description}</p>
        </section>
      )}
      <section className={styles.section}>
        <h2>What’s inside</h2>
        <Outline sections={course.sections} />
      </section>
      <section className={styles.section}>
        <h2>Reviews</h2>
        <Reviews courseId={id} />
      </section>
    </article>
  )
}

export default Course
