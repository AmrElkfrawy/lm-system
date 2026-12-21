import { FileText, Video } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { apiMessage } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import { formatCount, formatDuration } from '../../../features/courses/format'
import {
  deleteLesson,
  deleteSection,
  renameSection,
} from '../../../features/teaching/api'
import { nextOrder } from '../../../features/teaching/order'
import type { Lesson, Section } from '../../../types/course'
import styles from './EditCourse.module.css'
import LessonForm from './LessonForm'
import MoveButtons from './MoveButtons'
import TitleForm from './TitleForm'

async function confirmDelete(question: string, remove: () => Promise<unknown>) {
  if (!window.confirm(question)) return
  try {
    await remove()
  } catch (error) {
    toast.error(apiMessage(error))
  }
}

type SectionEditorProps = { sections: Section[]; index: number }

function SectionEditor({ sections, index }: SectionEditorProps) {
  const section = sections[index]
  // One form at a time: "rename", "add", or the id of the lesson being edited
  const [open, setOpen] = useState<'rename' | 'add' | number | null>(null)
  const close = () => setOpen(null)
  const { title, lessons } = section

  function onDelete() {
    const contents = lessons.length
      ? ` and its ${formatCount(lessons.length, 'lesson')}`
      : ''
    confirmDelete(`Delete “${title}”${contents}? This can’t be undone.`, () =>
      deleteSection(section.id),
    )
  }

  return (
    <section className={styles.courseSection} aria-label={title}>
      {open === 'rename' ? (
        <TitleForm
          label="Section title"
          submitLabel="Save"
          title={title}
          onCancel={close}
          onSave={async (newTitle) => {
            await renameSection(section.id, newTitle)
            close()
          }}
        />
      ) : (
        <div className={styles.row}>
          <h3 className={styles.rowTitle}>{title}</h3>
          <div className={styles.rowActions}>
            <MoveButtons kind="sections" items={sections} index={index} />
            <Button
              variant="quiet"
              aria-label={`Rename ${title}`}
              onClick={() => setOpen('rename')}
            >
              Rename
            </Button>
            <Button
              variant="quiet"
              aria-label={`Delete ${title}`}
              onClick={onDelete}
            >
              Delete
            </Button>
          </div>
        </div>
      )}

      <ul>
        {lessons.map((lesson, lessonIndex) => (
          <li key={lesson.id} className={styles.lesson}>
            {open === lesson.id ? (
              <LessonForm lesson={lesson} onClose={close} />
            ) : (
              <LessonRow
                lessons={lessons}
                index={lessonIndex}
                onEdit={() => setOpen(lesson.id)}
              />
            )}
          </li>
        ))}
      </ul>

      {open === 'add' ? (
        <LessonForm
          sectionId={section.id}
          order={nextOrder(lessons)}
          onClose={close}
        />
      ) : (
        <Button
          variant="secondary"
          aria-label={`Add lesson to ${title}`}
          onClick={() => setOpen('add')}
        >
          Add lesson
        </Button>
      )}
    </section>
  )
}

type LessonRowProps = { lessons: Lesson[]; index: number; onEdit: () => void }

function LessonRow({ lessons, index, onEdit }: LessonRowProps) {
  const lesson = lessons[index]
  const isVideo = lesson.content_type === 'video'
  const Icon = isVideo ? Video : FileText
  const details = [
    lesson.duration_seconds && formatDuration(lesson.duration_seconds),
    lesson.is_free && 'Free preview',
  ].filter(Boolean)

  return (
    <div className={styles.row}>
      <Icon size={20} aria-label={isVideo ? 'Video' : 'PDF'} />
      <div className={styles.rowTitle}>
        {lesson.title}
        {details.length > 0 && (
          <span className={styles.details}>{details.join(', ')}</span>
        )}
      </div>
      <div className={styles.rowActions}>
        <MoveButtons kind="lessons" items={lessons} index={index} />
        <Button
          variant="quiet"
          aria-label={`Edit ${lesson.title}`}
          onClick={onEdit}
        >
          Edit
        </Button>
        <Button
          variant="quiet"
          aria-label={`Delete ${lesson.title}`}
          onClick={() =>
            confirmDelete(
              `Delete “${lesson.title}”? This can’t be undone.`,
              () => deleteLesson(lesson.id),
            )
          }
        >
          Delete
        </Button>
      </div>
    </div>
  )
}

export default SectionEditor
