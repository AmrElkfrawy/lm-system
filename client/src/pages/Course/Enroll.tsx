import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import ProgressBar from '../../components/ProgressBar/ProgressBar'
import { formatPrice } from '../../features/courses/format'
import { useCourse } from '../../features/courses/queries'
import { enroll } from '../../features/learning/api'
import { useAppSelector } from '../../store/store'
import type { CourseDetail, Lesson, Progress } from '../../types/course'
import styles from './Course.module.css'

type EnrollProps = {
  course: CourseDetail
  lessons: Lesson[]
  progress?: Progress
}

// Only Stripe's webhook enrolls someone who paid, and they can be back here first
function ConfirmingPayment({ courseId }: { courseId: number }) {
  // shortcut: asks every 2 seconds without a limit. Add one if the webhook is often late.
  useCourse(String(courseId), 2000)
  const { t } = useTranslation()
  return (
    <div role="status" className={styles.enroll}>
      <strong>{t('course.confirming')}</strong>
      <p className={styles.muted}>{t('course.confirmingText')}</p>
    </div>
  )
}

// The one next step for this person: continue, enroll, log in or edit
function Enroll({ course, lessons, progress }: EnrollProps) {
  const { t } = useTranslation()
  const user = useAppSelector((state) => state.auth.session?.user)
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  // Stripe adds this to the address after a payment
  const hasPaid = params.has('paid')
  const enrolling = useMutation({
    mutationFn: () => enroll(course),
    onSuccess: () => {
      // A paid course isn't theirs yet: the payment page is about to open
      if (course.is_free) toast.success(t('course.enrolled'))
    },
    onError: (error) => toast.error(apiMessage(error)),
  })

  useEffect(() => {
    if (!hasPaid || !course.is_enrolled) return
    toast.success(t('course.paid'), { id: 'paid' })
    setParams({}, { replace: true })
  }, [hasPaid, course.is_enrolled, setParams, t])

  if (course.is_enrolled) {
    const done = progress?.completed_lesson_ids ?? []
    const next = lessons.find(({ id }) => !done.includes(id)) ?? lessons[0]
    return (
      <div className={styles.enroll}>
        {progress && lessons.length > 0 && (
          <ProgressBar
            label={t('common.progress', {
              done: done.length,
              total: lessons.length,
            })}
            value={done.length}
            max={lessons.length}
          />
        )}
        {next && (
          <ButtonLink to={`/courses/${course.id}/lessons/${next.id}`}>
            {done.length === 0
              ? t('course.start')
              : done.length < lessons.length
                ? t('course.continue')
                : t('course.again')}
          </ButtonLink>
        )}
      </div>
    )
  }

  if (hasPaid && !course.is_free && user?.role === 'student')
    return <ConfirmingPayment courseId={course.id} />

  return (
    <div className={styles.enroll}>
      <p className={styles.price}>{formatPrice(course)}</p>
      {!user && (
        <ButtonLink to="/login" state={{ from: location }}>
          {t('course.logInToEnroll')}
        </ButtonLink>
      )}
      {user?.role === 'student' && (
        <>
          <Button disabled={enrolling.isPending} onClick={() => enrolling.mutate()}>
            {enrolling.isPending ? t('course.enrolling') : t('course.enroll')}
          </Button>
          {!course.is_free && (
            <p className={styles.muted}>{t('course.stripe')}</p>
          )}
        </>
      )}
      {user?.id === course.teacher.id && (
        <ButtonLink to={`/teach/courses/${course.id}`} variant="secondary">
          {t('course.edit')}
        </ButtonLink>
      )}
    </div>
  )
}

export default Enroll
