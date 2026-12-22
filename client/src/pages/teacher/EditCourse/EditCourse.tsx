import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { apiMessage } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import ButtonLink from '../../../components/ButtonLink/ButtonLink'
import LoadCourse from '../../../features/courses/LoadCourse'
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
  const userId = useAppSelector((state) => state.auth.session?.user.id)
  return (
    <LoadCourse>
      {(course) =>
        // Published courses load for everyone, but only the owner can edit them
        course.teacher.id === userId ? <Editor course={course} /> : <NotFound />
      }
    </LoadCourse>
  )
}

function Editor({ course }: { course: CourseDetail }) {
  const { t } = useTranslation()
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
    if (isPublished && !window.confirm(t('teach.unpublishWarning'))) return
    run(
      () =>
        updateCourse(course.id, { status: isPublished ? 'draft' : 'published' }),
      isPublished ? t('teach.draftAgain') : t('teach.publishedToast'),
    )
  }

  async function onDelete() {
    if (!window.confirm(t('teach.deleteQuestion', { title: course.title }))) return
    if (await run(() => deleteCourse(course.id), t('teach.deleted')))
      navigate('/teach', { replace: true })
  }

  return (
    <div className={styles.page}>
      <Link to="/teach">{t('common.yourCourses')}</Link>
      <header className={styles.header}>
        <div className={styles.name}>
          <h1>
            <bdi>{course.title}</bdi>
          </h1>
          <StatusBadge status={course.status} />
        </div>
        <div className={styles.actions}>
          <ButtonLink to={`/courses/${course.id}`} variant="secondary">
            {t('teach.viewAsStudent')}
          </ButtonLink>
          <Button
            variant={isPublished ? 'secondary' : 'primary'}
            disabled={isBusy || (!isPublished && !hasLessons)}
            aria-describedby={hasLessons ? undefined : 'publish-hint'}
            onClick={onToggleStatus}
          >
            {isPublished ? t('teach.unpublish') : t('teach.publish')}
          </Button>
        </div>
      </header>
      {!isPublished && !hasLessons && (
        <p id="publish-hint" className={styles.hint}>
          {t('teach.publishHint')}
        </p>
      )}

      <section className={styles.section}>
        <h2>{t('common.lessons')}</h2>
        {course.sections.length === 0 && (
          <p className={styles.hint}>{t('teach.sectionsHint')}</p>
        )}
        {course.sections.map((section, index) => (
          <SectionEditor
            key={section.id}
            sections={course.sections}
            index={index}
          />
        ))}
        <TitleForm
          label={t('teach.newSectionTitle')}
          submitLabel={t('teach.addSection')}
          onSave={(title) =>
            createSection(course.id, title, nextOrder(course.sections))
          }
        />
      </section>

      <section className={styles.section}>
        <h2>{t('teach.details')}</h2>
        <CourseForm
          course={course}
          submitLabel={t('teach.saveDetails')}
          onSave={async (values) => {
            await updateCourse(course.id, values)
            toast.success(t('teach.detailsSaved'))
          }}
        />
      </section>

      <section className={styles.section}>
        <h2>{t('teach.deleteCourse')}</h2>
        <p className={styles.hint}>{t('teach.deleteHint')}</p>
        <Button variant="secondary" disabled={isBusy} onClick={onDelete}>
          {t('teach.deleteCourse')}
        </Button>
      </section>
    </div>
  )
}

export default EditCourse
