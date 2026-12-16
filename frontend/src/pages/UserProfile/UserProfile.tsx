import { isAxiosError } from 'axios'
import { useLocation, useParams } from 'react-router'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import Message from '../../components/Message/Message'
import CourseCard from '../../features/courses/CourseCard/CourseCard'
import { formatName } from '../../features/courses/format'
import { useUserProfile } from '../../features/profile/api'
import styles from './UserProfile.module.css'

const roles = { student: 'Student', teacher: 'Teacher', admin: 'Admin' }

// What other people see of a user. Your own details are under Profile in the menu.
function UserProfile() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { data: user, error, refetch } = useUserProfile(id)
  const status = isAxiosError(error) ? error.response?.status : undefined

  if (status === 404)
    return (
      <Message
        title="This profile isn’t available"
        text="The person may have left Learnloom."
      />
    )
  // Only teachers can be seen without an account
  if (status === 401)
    return (
      <Message title="Log in to see this profile">
        <ButtonLink to="/login" state={{ from: location }}>
          Log in
        </ButtonLink>
      </Message>
    )
  if (error && !user)
    return (
      <Message role="alert" title="We couldn’t load this profile">
        <Button onClick={() => refetch()}>Try again</Button>
      </Message>
    )
  if (!user) return <p role="status">Loading profile…</p>

  const isStudent = user.role === 'student'
  return (
    <article className={styles.page}>
      <header className={styles.person}>
        <img src={user.avatar} alt="" className={styles.avatar} />
        <h1>{formatName(user)}</h1>
        <p className={styles.muted}>{roles[user.role]}</p>
        {user.bio && (
          <section className={styles.about}>
            <h2>About</h2>
            <p>{user.bio}</p>
          </section>
        )}
      </header>

      <section className={styles.courses}>
        <h2>{isStudent ? 'Enrolled courses' : 'Courses'}</h2>
        {user.courses.length === 0 && (
          <p className={styles.muted}>
            {isStudent ? 'Not enrolled in a course yet.' : 'No courses yet.'}
          </p>
        )}
        <ul className={styles.grid}>
          {user.courses.map((course) => (
            <li key={course.id}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}

export default UserProfile
