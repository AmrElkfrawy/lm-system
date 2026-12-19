import { Link } from 'react-router'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import { formatCount, formatPrice } from '../../../features/courses/format'
import Rating from '../../../features/courses/Rating'
import { useTeachingCourses } from '../../../features/teaching/api'
import Stats from '../../../features/teaching/Stats/Stats'
import StatusBadge from '../../../features/teaching/StatusBadge/StatusBadge'
import styles from './Dashboard.module.css'

function Dashboard() {
  const { data: courses, isError, refetch } = useTeachingCourses()

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <h1>Your courses</h1>
        <ButtonLink to="/teach/courses/new">New course</ButtonLink>
      </div>

      {courses?.length ? <Stats /> : null}

      {isError ? (
        <Message role="alert" title="We couldn’t load your courses">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !courses ? (
        <p role="status">Loading your courses…</p>
      ) : courses.length === 0 ? (
        <Message
          title="You haven’t created a course yet"
          text="Start with a title. You can add lessons and publish when you’re ready."
        />
      ) : (
        <ul className={styles.list}>
          {courses.map((course) => (
            <li key={course.id} className={styles.course}>
              <div className={styles.name}>
                <Link to={`/teach/courses/${course.id}`}>{course.title}</Link>
                <StatusBadge status={course.status} />
              </div>
              <p className={styles.meta}>
                <span>{formatPrice(course)}</span>
                <span>{formatCount(course.students_count, 'student')}</span>
                <Rating {...course} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Dashboard
