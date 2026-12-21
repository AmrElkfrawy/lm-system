import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import Message from '../../components/Message/Message'
import ProgressBar from '../../components/ProgressBar/ProgressBar'
import LoadCourse from '../../features/courses/LoadCourse'
import Outline from '../../features/courses/Outline/Outline'
import { setLessonDone, useProgress } from '../../features/learning/api'
import type { CourseDetail, Lesson as LessonType } from '../../types/course'
import NotFound from '../NotFound/NotFound'
import Comments from './Comments'
import styles from './Lesson.module.css'
import LessonFile from './LessonFile'

function Lesson() {
  const { lessonId } = useParams()
  return (
    <LoadCourse>
      {(course) => {
        const lessons = course.sections.flatMap((section) => section.lessons)
        const index = lessons.findIndex(({ id }) => String(id) === lessonId)
        if (index < 0) return <NotFound />
        return (
          // Start fresh for each lesson, so nothing carries over from the last one
          <LessonPage
            key={lessonId}
            course={course}
            lesson={lessons[index]}
            next={lessons[index + 1]}
          />
        )
      }}
    </LoadCourse>
  )
}

// Opens a long list at this lesson. scrollIntoView would move the page too, on phones.
function showCurrent(side: HTMLElement | null) {
  const current = side?.querySelector<HTMLElement>('[aria-current]')
  if (side && current) side.scrollTop = current.offsetTop - side.clientHeight / 2
}

type LessonPageProps = {
  course: CourseDetail
  lesson: LessonType
  next?: LessonType
}

function LessonPage({ course, lesson, next }: LessonPageProps) {
  const { t } = useTranslation()
  const { data: progress } = useProgress(course)
  const marking = useMutation({
    mutationFn: (isDone: boolean) => setLessonDone(course.id, lesson.id, isDone),
    onError: (error) => toast.error(apiMessage(error)),
  })
  const isDone = progress?.completed_lesson_ids.includes(lesson.id) ?? false
  const isFinished =
    progress !== undefined && progress.completed_lessons === progress.total_lessons

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <Link to={`/courses/${course.id}`}>
          <bdi>{course.title}</bdi>
        </Link>
        <h1 className={styles.title}>
          <bdi>{lesson.title}</bdi>
        </h1>

        {lesson.is_locked ? (
          <Message
            title={t('lesson.locked')}
            text={t('lesson.lockedText')}
          >
            <ButtonLink to={`/courses/${course.id}`}>
              {t('lesson.goToCourse')}
            </ButtonLink>
          </Message>
        ) : (
          <>
            <LessonFile
              lesson={lesson}
              onEnded={() => {
                if (course.is_enrolled && !isDone) marking.mutate(true)
              }}
            />
            <div className={styles.actions}>
              {progress && (
                <Button
                  variant={isDone ? 'quiet' : 'primary'}
                  disabled={marking.isPending}
                  onClick={() => marking.mutate(!isDone)}
                >
                  {isDone ? t('lesson.markNotDone') : t('lesson.markDone')}
                </Button>
              )}
              {next && (
                <ButtonLink
                  to={`/courses/${course.id}/lessons/${next.id}`}
                  variant={progress && !isDone ? 'secondary' : 'primary'}
                >
                  {t('lesson.next')}
                </ButtonLink>
              )}
            </div>
            {isFinished && (
              <p role="status" className={styles.notes}>
                <Trans
                  i18nKey="lesson.finished"
                  components={{ review: <Link to={`/courses/${course.id}`} /> }}
                />
              </p>
            )}
            {lesson.caption && (
              <p className={styles.notes}>
                <bdi>{lesson.caption}</bdi>
              </p>
            )}
            <Comments course={course} lessonId={lesson.id} />
          </>
        )}
      </div>

      <aside
        ref={showCurrent}
        className={styles.side}
        aria-label={t('lesson.side')}
      >
        <h2>{t('common.lessons')}</h2>
        {progress && (
          <ProgressBar
            done={progress.completed_lessons}
            total={progress.total_lessons}
          />
        )}
        <Outline course={course} completedIds={progress?.completed_lesson_ids} />
      </aside>
    </div>
  )
}

export default Lesson
