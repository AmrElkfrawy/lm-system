import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import SelectField from '../../../components/SelectField/SelectField'
import TextAreaField from '../../../components/TextAreaField/TextAreaField'
import TextField from '../../../components/TextField/TextField'
import { say } from '../../../i18n'
import type { Course } from '../../../types/course'
import { useCategories } from '../../courses/queries'
import { thumbnailFile } from '../files'
import styles from './CourseForm.module.css'

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, say('validation.courseTitle'))
    .max(255, say('validation.maxLength', { max: 255 })),
  description: z.string(),
  category: z.string(),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, say('validation.price')),
  thumbnail: thumbnailFile,
})

type CourseFormProps = {
  course?: Course
  submitLabel: string
  onSave: (values: z.output<typeof schema>) => Promise<unknown>
}

function CourseForm({ course, submitLabel, onSave }: CourseFormProps) {
  const { t } = useTranslation()
  const categories = useCategories()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: course?.title ?? '',
      description: course?.description ?? '',
      category: String(course?.category?.id ?? ''),
      price: course?.price ?? '0',
    },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await onSave(values)
      form.resetField('thumbnail')
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  // A select can't show a saved category before the list has loaded
  if (categories.isPending) return <p role="status">{t('common.loading')}</p>

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextField
        label={t('teach.title')}
        error={errors.title?.message}
        {...form.register('title')}
      />
      <TextAreaField
        label={t('teach.description')}
        rows={6}
        error={errors.description?.message}
        {...form.register('description')}
      />
      <div className={styles.row}>
        <SelectField
          label={t('teach.category')}
          error={
            errors.category?.message ??
            (categories.isError ? t('teach.categoriesError') : undefined)
          }
          {...form.register('category')}
        >
          <option value="">{t('teach.noCategory')}</option>
          {categories.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          {categories.isError && course?.category && (
            <option value={course.category.id}>{course.category.name}</option>
          )}
        </SelectField>
        <TextField
          label={t('teach.price')}
          inputMode="decimal"
          hint={t('teach.priceHint')}
          error={errors.price?.message}
          {...form.register('price')}
        />
      </div>
      <TextField
        label={t('teach.cover')}
        type="file"
        accept="image/*"
        hint={
          course?.thumbnail
            ? t('teach.coverReplace')
            : t('teach.coverHint')
        }
        error={errors.thumbnail?.message}
        {...form.register('thumbnail')}
      />
      {errors.root && (
        <p role="alert" className={styles.error}>
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t('common.saving') : submitLabel}
      </Button>
    </form>
  )
}

export default CourseForm
