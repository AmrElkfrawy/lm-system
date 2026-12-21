import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import ProgressBar from '../../../components/ProgressBar/ProgressBar'
import CourseCard from '../../../features/courses/CourseCard/CourseCard'
import { useMyCourses } from '../../../features/learning/api'
import styles from './MyCourses.module.css'

function MyCourses() {
  const { data: courses, isError, refetch } = useMyCourses()

  return (
    <section className={styles.page}>
      <h1>My courses</h1>

      {isError && !courses ? (
        <Message role="alert" title="We couldn’t load your courses">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !courses ? (
        <p role="status">Loading your courses…</p>
      ) : courses.length === 0 ? (
        <Message
          title="You haven’t enrolled in a course yet"
          text="Courses you enroll in will appear here."
        >
          <ButtonLink to="/courses">Browse courses</ButtonLink>
        </Message>
      ) : (
        <ul className={styles.grid}>
          {courses.map((course) => (
            <li key={course.id}>
              <CourseCard course={course}>
                {course.status === 'published' ? (
                  <ProgressBar
                    label={`${course.completed_lessons} of ${course.total_lessons} completed`}
                    value={course.completed_lessons}
                    max={course.total_lessons}
                  />
                ) : (
                  <p className={styles.note}>
                    The teacher has unpublished this course for now.
                  </p>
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
