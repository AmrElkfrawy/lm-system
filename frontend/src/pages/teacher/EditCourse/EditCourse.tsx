import { isAxiosError } from 'axios'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router'
import { apiMessage } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import Message from '../../../components/Message/Message'
import { useCourse } from '../../../features/courses/queries'
import {
  createSection,
  deleteCourse,
  updateCourse,
} from '../../../features/teaching/api'
import CourseForm from '../../../features/teaching/CourseForm/CourseForm'
import { nextOrder } from '../../../features/teaching/order'
import StatusBadge from '../../../features/teaching/StatusBadge/StatusBadge'
import { useAppSelector } from '../../../store/store'
import type { CourseDetail } from '../../../types/course'
import NotFound from '../../NotFound/NotFound'
import styles from './EditCourse.module.css'
import SectionEditor from './SectionEditor'
import TitleForm from './TitleForm'

function EditCourse() {
  const { id = '' } = useParams()
  return /^\d+$/.test(id) ? <LoadCourse key={id} id={id} /> : <NotFound />
}

function LoadCourse({ id }: { id: string }) {
  const { data: course, error, refetch } = useCourse(id)
  const userId = useAppSelector((state) => state.auth.session?.user.id)

  if (isAxiosError(error) && error.response?.status === 404) return <NotFound />
  // Keep the editor open if only a background reload failed
  if (error && !course)
    return (
      <Message role="alert" title="We couldn’t load this course">
        <Button onClick={() => refetch()}>Try again</Button>
      </Message>
    )
  if (!course) return <p role="status">Loading course…</p>
  // Published courses load for everyone, but only the owner can edit them
  if (course.teacher.id !== userId) return <NotFound />
  return <Editor course={course} />
}

function Editor({ course }: { course: CourseDetail }) {
  const navigate = useNavigate()
  const [isBusy, setIsBusy] = useState(false)
  const isPublished = course.status === 'published'
  const hasLessons = course.sections.some(({ lessons }) => lessons.length > 0)

  async function run(action: () => Promise<unknown>, done: string) {
    setIsBusy(true)
    try {
      await action()
      toast.success(done)
      return true
    } catch (error) {
      toast.error(apiMessage(error))
      return false
    } finally {
      setIsBusy(false)
    }
  }

  function onToggleStatus() {
    // The API hides drafts from everyone but the owner
    const warning =
      'Unpublish this course? Nobody can open it until you publish again, including students who are already enrolled.'
    if (isPublished && !window.confirm(warning)) return
    run(
      () =>
        updateCourse(course.id, { status: isPublished ? 'draft' : 'published' }),
      isPublished ? 'Course is a draft again' : 'Course published',
    )
  }

  async function onDelete() {
    const question = `Delete “${course.title}” with all its lessons, reviews and enrollments? Students will lose access. This can’t be undone.`
    if (!window.confirm(question)) return
    if (await run(() => deleteCourse(course.id), 'Course deleted'))
      navigate('/teach', { replace: true })
  }

  return (
    <div className={styles.page}>
      <Link to="/teach">Your courses</Link>
      <header className={styles.header}>
        <div className={styles.name}>
          <h1>{course.title}</h1>
          <StatusBadge status={course.status} />
        </div>
        <div className={styles.actions}>
          <ButtonLink to={`/courses/${course.id}`} variant="secondary">
            View as student
          </ButtonLink>
          <Button
            variant={isPublished ? 'secondary' : 'primary'}
            disabled={isBusy || (!isPublished && !hasLessons)}
            aria-describedby={hasLessons ? undefined : 'publish-hint'}
            onClick={onToggleStatus}
          >
            {isPublished ? 'Unpublish' : 'Publish'}
          </Button>
        </div>
      </header>
      {!isPublished && !hasLessons && (
        <p id="publish-hint" className={styles.hint}>
          Add at least one lesson before you publish.
        </p>
      )}

      <section className={styles.section}>
        <h2>Lessons</h2>
        {course.sections.length === 0 && (
          <p className={styles.hint}>
            Lessons live in sections. Add your first section to start.
          </p>
        )}
        {course.sections.map((section) => (
          <SectionEditor key={section.id} section={section} />
        ))}
        <TitleForm
          label="New section title"
          submitLabel="Add section"
          onSave={(title) =>
            createSection(course.id, title, nextOrder(course.sections))
          }
        />
      </section>

      <section className={styles.section}>
        <h2>Details</h2>
        <CourseForm
          course={course}
          submitLabel="Save details"
          onSave={async (values) => {
            await updateCourse(course.id, values)
            toast.success('Details saved')
          }}
        />
      </section>

      <section className={styles.section}>
        <h2>Delete course</h2>
        <p className={styles.hint}>
          Removes the course for everyone, including enrolled students.
        </p>
        <Button variant="secondary" disabled={isBusy} onClick={onDelete}>
          Delete course
        </Button>
      </section>
    </div>
  )
}

export default EditCourse
