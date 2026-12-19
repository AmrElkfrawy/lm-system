import { formatCount, formatDuration } from '../../features/courses/format'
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
  const { data: progress } = useProgress(course)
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
          <p className={styles.muted}>
            By <PersonLink person={course.teacher} />
          </p>
          <p className={styles.muted}>
            <Rating {...course} /> · {formatCount(course.students_count, 'student')}
          </p>
          <MessageTeacher teacher={course.teacher} />
        </div>
        <aside aria-label="Course summary" className={styles.summary}>
          <Thumbnail src={course.thumbnail} />
          <Enroll course={course} lessons={lessons} progress={progress} />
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
        <Outline
          course={course}
          completedIds={progress?.completed_lesson_ids}
        />
      </section>
      <section className={styles.section}>
        <h2>Reviews</h2>
        <Reviews course={course} />
      </section>
    </article>
  )
}

export default Course
