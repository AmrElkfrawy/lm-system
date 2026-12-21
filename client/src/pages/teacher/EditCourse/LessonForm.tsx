import { zodResolver } from '@hookform/resolvers/zod'
import { isCancel } from 'axios'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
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
import { say } from '../../../i18n'
import type { Lesson } from '../../../types/course'
import styles from './EditCourse.module.css'

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, say('validation.title'))
    .max(255, say('validation.maxLength', { max: 255 })),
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
  const { t } = useTranslation()
  const [progress, setProgress] = useState<number | null>(null)
  const [upload, setUpload] = useState<AbortController | null>(null)
  const form = useForm({
    resolver: zodResolver(
      lesson
        ? schema
        : schema.refine(({ file }) => file, {
            path: ['file'],
            ...say('validation.lessonFile'),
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
        label={t('teach.lessonTitle')}
        autoFocus
        error={errors.title?.message}
        {...form.register('title')}
      />
      <TextField
        label={t('teach.lessonFile')}
        type="file"
        accept={LESSON_FILES}
        hint={
          lesson
            ? t('teach.fileReplace')
            : t('teach.fileHint')
        }
        error={errors.file?.message}
        {...form.register('file')}
      />
      <TextAreaField
        label={t('teach.notes')}
        rows={3}
        error={errors.caption?.message}
        {...form.register('caption')}
      />
      <label className={styles.checkbox}>
        <input type="checkbox" {...form.register('is_free')} />
        {t('teach.freeCheckbox')}
      </label>
      {progress !== null && (
        <label className={styles.progress}>
          {progress < 1
            ? t('teach.uploading', { percent: Math.floor(progress * 100) })
            : t('teach.savingFile')}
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
          {isSubmitting
            ? t('common.saving')
            : lesson
              ? t('teach.saveLesson')
              : t('teach.addLesson')}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}

export default LessonForm
