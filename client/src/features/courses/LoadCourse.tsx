import { isAxiosError } from 'axios'
import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import NotFound from '../../pages/NotFound/NotFound'
import type { CourseDetail } from '../../types/course'
import { useCourse } from './queries'

type LoadCourseProps = { children: (course: CourseDetail) => ReactNode }

// Loads the course named in the URL, for every page that starts with /courses/:id
function LoadCourse({ children }: LoadCourseProps) {
  const { id = '' } = useParams()
  return /^\d+$/.test(id) ? (
    <Load key={id} id={id}>
      {children}
    </Load>
  ) : (
    <NotFound />
  )
}

function Load({ id, children }: LoadCourseProps & { id: string }) {
  const { data: course, error, refetch } = useCourse(id)
  const { t } = useTranslation()

  if (isAxiosError(error) && error.response?.status === 404) return <NotFound />
  // Keep the page if only a background reload failed
  if (error && !course)
    return (
      <Message role="alert" title={t('course.loadError')}>
        <Button onClick={() => refetch()}>{t('common.tryAgain')}</Button>
      </Message>
    )
  if (!course) return <p role="status">{t('course.loading')}</p>
  return <Fragment>{children(course)}</Fragment>
}

export default LoadCourse
