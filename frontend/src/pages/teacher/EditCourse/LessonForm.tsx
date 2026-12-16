import { zodResolver } from '@hookform/resolvers/zod'
import { isCancel } from 'axios'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import TextAreaField from '../../../components/TextAreaField/TextAreaField'
import TextField from '../../../components/TextField/TextField'
import { saveLesson } from '../../../features/teaching/api'
import {
  isPdf,
  LESSON_FILES,
  lessonFile,
  readDuration,
} from '../../../features/teaching/files'
import type { Lesson } from '../../../types/course'
import styles from './EditCourse.module.css'

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter a title.')
    .max(255, 'Use 255 characters or fewer.'),
  caption: z.string(),
  file: lessonFile,
  is_free: z.boolean(),
})

type LessonFormProps = { onClose: () => void } & (
  | { lesson: Lesson }
  | { lesson?: undefined; sectionId: number; order: number }
)

function LessonForm(props: LessonFormProps) {
  const { lesson, onClose } = props
  const [progress, setProgress] = useState<number | null>(null)
  const [upload, setUpload] = useState<AbortController | null>(null)
  const form = useForm({
    resolver: zodResolver(
      lesson
        ? schema
        : schema.refine(({ file }) => file, {
            path: ['file'],
            message: 'Choose a video or PDF file.',
          }),
    ),
    defaultValues: {
      title: lesson?.title ?? '',
      caption: lesson?.caption ?? '',
      is_free: lesson?.is_free ?? false,
    },
  })
  const { errors, isSubmitting } = form.formState

  // Cancelling or leaving the page also stops the upload
  useEffect(() => () => upload?.abort(), [upload])

  const onSubmit = form.handleSubmit(async ({ file, ...values }) => {
    const controller = new AbortController()
    setUpload(controller)
    try {
      await saveLesson(
        props.lesson
          ? { lessonId: props.lesson.id }
          : { sectionId: props.sectionId },
        {
          ...values,
          ...(!props.lesson && { order: String(props.order) }),
          ...(file &&
            (isPdf(file)
              ? { content_type: 'pdf', pdf: file, duration_seconds: '' }
              : {
                  content_type: 'video',
                  video: file,
                  duration_seconds: (await readDuration(file)) ?? '',
                })),
        },
        {
          signal: controller.signal,
          onUploadProgress: file
            ? ({ progress = 0 }) => setProgress(progress)
            : undefined,
        },
      )
      onClose()
    } catch (error) {
      if (isCancel(error)) return
      setProgress(null)
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.lessonForm} noValidate onSubmit={onSubmit}>
      <TextField
        label="Lesson title"
        autoFocus
        error={errors.title?.message}
        {...form.register('title')}
      />
      <TextField
        label="Video or PDF"
        type="file"
        accept={LESSON_FILES}
        hint={
          lesson
            ? 'Choose a file only to replace the current one.'
            : 'Videos up to 500 MB, PDFs up to 25 MB. MP4 works best.'
        }
        error={errors.file?.message}
        {...form.register('file')}
      />
      <TextAreaField
        label="Notes (optional)"
        rows={3}
        error={errors.caption?.message}
        {...form.register('caption')}
      />
      <label className={styles.checkbox}>
        <input type="checkbox" {...form.register('is_free')} />
        Free preview: anyone can open this lesson
      </label>
      {progress !== null && (
        <label className={styles.progress}>
          {progress < 1
            ? `Uploading ${Math.floor(progress * 100)}%`
            : 'Saving the file…'}
          <progress value={progress} />
        </label>
      )}
      {errors.root && (
        <p role="alert" className={styles.error}>
          {errors.root.message}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : lesson ? 'Save lesson' : 'Add lesson'}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export default LessonForm
