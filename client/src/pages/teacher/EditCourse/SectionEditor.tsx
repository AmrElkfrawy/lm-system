import { FileText, Video } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { apiMessage } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import { formatDuration } from '../../../features/courses/format'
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
  const { t } = useTranslation()
  const section = sections[index]
  // One form at a time: "rename", "add", or the id of the lesson being edited
  const [open, setOpen] = useState<'rename' | 'add' | number | null>(null)
  const close = () => setOpen(null)
  const { title, lessons } = section

  function onDelete() {
    const question = lessons.length
      ? t('teach.deleteSectionLessons', {
          title,
          lessons: t('count.lesson', { count: lessons.length }),
        })
      : t('common.cantUndo', { title })
    confirmDelete(question, () => deleteSection(section.id))
  }

  return (
    <section className={styles.courseSection} aria-label={title}>
      {open === 'rename' ? (
        <TitleForm
          label={t('teach.sectionTitle')}
          submitLabel={t('common.save')}
          title={title}
          onCancel={close}
          onSave={async (newTitle) => {
            await renameSection(section.id, newTitle)
            close()
          }}
        />
      ) : (
        <div className={styles.row}>
          <h3 className={styles.rowTitle}>
            <bdi>{title}</bdi>
          </h3>
          <div className={styles.rowActions}>
            <MoveButtons kind="sections" items={sections} index={index} />
            <Button
              variant="quiet"
              aria-label={t('teach.renameName', { title })}
              onClick={() => setOpen('rename')}
            >
              {t('teach.rename')}
            </Button>
            <Button
              variant="quiet"
              aria-label={t('teach.deleteName', { title })}
              onClick={onDelete}
            >
              {t('common.delete')}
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
          aria-label={t('teach.addLessonTo', { title })}
          onClick={() => setOpen('add')}
        >
          {t('teach.addLesson')}
        </Button>
      )}
    </section>
  )
}

type LessonRowProps = { lessons: Lesson[]; index: number; onEdit: () => void }

function LessonRow({ lessons, index, onEdit }: LessonRowProps) {
  const { t } = useTranslation()
  const lesson = lessons[index]
  const isVideo = lesson.content_type === 'video'
  const Icon = isVideo ? Video : FileText
  const details = [
    lesson.duration_seconds && formatDuration(lesson.duration_seconds),
    lesson.is_free && t('common.freePreview'),
  ].filter(Boolean)

  return (
    <div className={styles.row}>
      <Icon size={20} aria-label={isVideo ? t('common.video') : t('common.pdf')} />
      <div className={styles.rowTitle}>
        <bdi>{lesson.title}</bdi>
        {details.length > 0 && (
          <span className={styles.details}>{details.join(t('common.separator'))}</span>
        )}
      </div>
      <div className={styles.rowActions}>
        <MoveButtons kind="lessons" items={lessons} index={index} />
        <Button
          variant="quiet"
          aria-label={t('teach.editName', { title: lesson.title })}
          onClick={onEdit}
        >
          {t('common.edit')}
        </Button>
        <Button
          variant="quiet"
          aria-label={t('teach.deleteName', { title: lesson.title })}
          onClick={() =>
            confirmDelete(t('common.cantUndo', { title: lesson.title }), () =>
              deleteLesson(lesson.id),
            )
          }
        >
          {t('common.delete')}
        </Button>
      </div>
    </div>
  )
}

export default SectionEditor
