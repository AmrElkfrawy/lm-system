import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import TextField from '../../../components/TextField/TextField'
import { say } from '../../../i18n'
import styles from './EditCourse.module.css'

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, say('validation.title'))
    .max(255, say('validation.maxLength', { max: 255 })),
})

type TitleFormProps = {
  label: string
  submitLabel: string
  title?: string
  onSave: (title: string) => Promise<unknown>
  onCancel?: () => void
}

// Adds a section, or renames one
function TitleForm({
  label,
  submitLabel,
  title = '',
  onSave,
  onCancel,
}: TitleFormProps) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await onSave(values.title)
      form.reset()
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.titleForm} noValidate onSubmit={onSubmit}>
      <TextField
        label={label}
        autoFocus={Boolean(onCancel)}
        error={errors.title?.message ?? errors.root?.message}
        {...form.register('title')}
      />
      <div className={styles.actions}>
        <Button type="submit" variant="secondary" disabled={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="quiet" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        )}
      </div>
    </form>
  )
}

export default TitleForm
