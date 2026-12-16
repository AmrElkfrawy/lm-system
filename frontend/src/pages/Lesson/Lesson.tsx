import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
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

type LessonPageProps = {
  course: CourseDetail
  lesson: LessonType
  next?: LessonType
}

function LessonPage({ course, lesson, next }: LessonPageProps) {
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
        <Link to={`/courses/${course.id}`}>{course.title}</Link>
        <h1 className={styles.title}>{lesson.title}</h1>

        {lesson.is_locked ? (
          <Message
            title="This lesson is locked"
            text="Enroll in the course to open it."
          >
            <ButtonLink to={`/courses/${course.id}`}>Go to the course</ButtonLink>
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
                  {isDone ? 'Mark as not completed' : 'Mark as completed'}
                </Button>
              )}
              {next && (
                <ButtonLink
                  to={`/courses/${course.id}/lessons/${next.id}`}
                  variant={progress && !isDone ? 'secondary' : 'primary'}
                >
                  Next lesson
                </ButtonLink>
              )}
            </div>
            {isFinished && (
              <p role="status" className={styles.notes}>
                You’ve completed every lesson.{' '}
                <Link to={`/courses/${course.id}`}>
                  Go to the course to leave a review
                </Link>
              </p>
            )}
            {lesson.caption && <p className={styles.notes}>{lesson.caption}</p>}
            <Comments course={course} lessonId={lesson.id} />
          </>
        )}
      </div>

      <aside className={styles.side} aria-label="Course lessons">
        <h2>Lessons</h2>
        {progress && (
          <ProgressBar
            label={`${progress.completed_lessons} of ${progress.total_lessons} completed`}
            value={progress.completed_lessons}
            max={progress.total_lessons}
          />
        )}
        <Outline course={course} completedIds={progress?.completed_lesson_ids} />
      </aside>
    </div>
  )
}

export default Lesson
