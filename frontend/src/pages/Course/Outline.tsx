import { FileText, Video } from 'lucide-react'
import { formatDuration } from '../../features/courses/format'
import type { Section } from '../../types/course'
import styles from './Course.module.css'

function Outline({ sections }: { sections: Section[] }) {
  if (sections.length === 0)
    return <p className={styles.muted}>No lessons have been added yet.</p>

  return (
    <ol className={styles.outline}>
      {sections.map((section) => (
        <li key={section.id}>
          <h3 className={styles.sectionTitle}>{section.title}</h3>
          <ol>
            {section.lessons.map((lesson) => {
              const isVideo = lesson.content_type === 'video'
              const Icon = isVideo ? Video : FileText
              return (
                <li key={lesson.id} className={styles.lesson}>
                  <Icon size={20} aria-label={isVideo ? 'Video' : 'PDF'} />
                  <span className={styles.lessonTitle}>{lesson.title}</span>
                  {lesson.is_free && (
                    <span className={styles.preview}>Free preview</span>
                  )}
                  {lesson.duration_seconds ? (
                    <span className={styles.muted}>
                      {formatDuration(lesson.duration_seconds)}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </li>
      ))}
    </ol>
  )
}

export default Outline
