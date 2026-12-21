import { Link, useNavigate } from 'react-router'
import { createCourse } from '../../../features/teaching/api'
import CourseForm from '../../../features/teaching/CourseForm/CourseForm'
import styles from './NewCourse.module.css'

function NewCourse() {
  const navigate = useNavigate()

  return (
    <section className={styles.page}>
      <Link to="/teach">Your courses</Link>
      <h1>New course</h1>
      <p className={styles.intro}>
        It starts as a draft that only you can see. You add lessons next.
      </p>
      <div className={styles.details}>
        <CourseForm
          submitLabel="Create draft"
          onSave={async (values) => {
            const { id } = await createCourse(values)
            navigate(`/teach/courses/${id}`, { replace: true })
          }}
        />
      </div>
    </section>
  )
}

export default NewCourse
