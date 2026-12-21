import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import SelectField from '../../../components/SelectField/SelectField'
import TextAreaField from '../../../components/TextAreaField/TextAreaField'
import TextField from '../../../components/TextField/TextField'
import type { Course } from '../../../types/course'
import { useCategories } from '../../courses/queries'
import { thumbnailFile } from '../files'
import styles from './CourseForm.module.css'

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give your course a title.')
    .max(255, 'Use 255 characters or fewer.'),
  description: z.string(),
  category: z.string(),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, 'Enter a price such as 0, 20 or 49.99.'),
  thumbnail: thumbnailFile,
})

type CourseFormProps = {
  course?: Course
  submitLabel: string
  onSave: (values: z.output<typeof schema>) => Promise<unknown>
}

function CourseForm({ course, submitLabel, onSave }: CourseFormProps) {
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
  if (categories.isPending) return <p role="status">Loading…</p>

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextField
        label="Title"
        error={errors.title?.message}
        {...form.register('title')}
      />
      <TextAreaField
        label="Description"
        rows={6}
        error={errors.description?.message}
        {...form.register('description')}
      />
      <div className={styles.row}>
        <SelectField
          label="Category"
          error={
            errors.category?.message ??
            (categories.isError ? 'We couldn’t load the categories.' : undefined)
          }
          {...form.register('category')}
        >
          <option value="">No category</option>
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
          label="Price (USD)"
          inputMode="decimal"
          hint="Use 0 for a free course."
          error={errors.price?.message}
          {...form.register('price')}
        />
      </div>
      <TextField
        label="Cover image"
        type="file"
        accept="image/*"
        hint={
          course?.thumbnail
            ? 'Choose a file only to replace the current image.'
            : 'Optional. Wide images look best, up to 5 MB.'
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
        {isSubmitting ? 'Saving…' : submitLabel}
      </Button>
    </form>
  )
}

export default CourseForm
