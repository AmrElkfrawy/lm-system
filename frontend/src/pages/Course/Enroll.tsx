import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useLocation } from 'react-router'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import ProgressBar from '../../components/ProgressBar/ProgressBar'
import { formatPrice } from '../../features/courses/format'
import { enroll } from '../../features/learning/api'
import { useAppSelector } from '../../store/store'
import type { CourseDetail, Lesson, Progress } from '../../types/course'
import styles from './Course.module.css'

type EnrollProps = {
  course: CourseDetail
  lessons: Lesson[]
  progress?: Progress
}

// The one next step for this person: continue, enroll, log in or edit
function Enroll({ course, lessons, progress }: EnrollProps) {
  const user = useAppSelector((state) => state.auth.session?.user)
  const location = useLocation()
  const enrolling = useMutation({
    mutationFn: () => enroll(course),
    onSuccess: () => {
      // A paid course isn't theirs yet: the payment page is about to open
      if (course.is_free) toast.success('You’re enrolled')
    },
    onError: (error) => toast.error(apiMessage(error)),
  })

  if (course.is_enrolled) {
    const done = progress?.completed_lesson_ids ?? []
    const next = lessons.find(({ id }) => !done.includes(id)) ?? lessons[0]
    return (
      <div className={styles.enroll}>
        {progress && lessons.length > 0 && (
          <ProgressBar
            label={`${done.length} of ${lessons.length} completed`}
            value={done.length}
            max={lessons.length}
          />
        )}
        {next && (
          <ButtonLink to={`/courses/${course.id}/lessons/${next.id}`}>
            {done.length === 0
              ? 'Start learning'
              : done.length < lessons.length
                ? 'Continue learning'
                : 'Watch again'}
          </ButtonLink>
        )}
      </div>
    )
  }

  return (
    <div className={styles.enroll}>
      <p className={styles.price}>{formatPrice(course)}</p>
      {!user && (
        <ButtonLink to="/login" state={{ from: location }}>
          Log in to enroll
        </ButtonLink>
      )}
      {user?.role === 'student' && (
        <>
          <Button disabled={enrolling.isPending} onClick={() => enrolling.mutate()}>
            {enrolling.isPending ? 'Enrolling…' : 'Enroll'}
          </Button>
          {!course.is_free && (
            <p className={styles.muted}>
              You’ll pay by card on Stripe’s secure page, then come back here.
            </p>
          )}
        </>
      )}
      {user?.id === course.teacher.id && (
        <ButtonLink to={`/teach/courses/${course.id}`} variant="secondary">
          Edit course
        </ButtonLink>
      )}
    </div>
  )
}

export default Enroll
