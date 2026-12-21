import { CircleCheck, FileText, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import type { CourseDetail, Lesson } from '../../../types/course'
import { formatDuration } from '../format'
import styles from './Outline.module.css'

type OutlineProps = { course: CourseDetail; completedIds?: number[] }

function LessonIcon({ lesson, isDone }: { lesson: Lesson; isDone: boolean }) {
  const { t } = useTranslation()
  if (isDone)
    return (
      <CircleCheck
        size={20}
        aria-label={t('common.completed')}
        className={styles.done}
      />
    )
  return lesson.content_type === 'video' ? (
    <Video size={20} aria-label={t('common.video')} />
  ) : (
    <FileText size={20} aria-label={t('common.pdf')} />
  )
}

// Links only the lessons this person can open
function Outline({ course, completedIds = [] }: OutlineProps) {
  const { t } = useTranslation()
  if (course.sections.length === 0)
    return <p className={styles.empty}>{t('course.noLessons')}</p>

  return (
    <ol className={styles.outline}>
      {course.sections.map((section) => (
        <li key={section.id}>
          <h3 className={styles.sectionTitle}>
            <bdi>{section.title}</bdi>
          </h3>
          <ol>
            {section.lessons.map((lesson) => (
              <li key={lesson.id} className={styles.lesson}>
                <LessonIcon
                  lesson={lesson}
                  isDone={completedIds.includes(lesson.id)}
                />
                <span className={styles.title}>
                  <bdi>
                    {lesson.is_locked ? (
                      lesson.title
                    ) : (
                      <NavLink to={`/courses/${course.id}/lessons/${lesson.id}`}>
                        {lesson.title}
                      </NavLink>
                    )}
                  </bdi>
                </span>
                {lesson.is_free && !course.is_enrolled && (
                  <span className={styles.preview}>{t('common.freePreview')}</span>
                )}
                {lesson.duration_seconds ? (
                  <span className={styles.duration}>
                    {formatDuration(lesson.duration_seconds)}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  )
}

export default Outline
