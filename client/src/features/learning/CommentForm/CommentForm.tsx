import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import TextAreaField from '../../../components/TextAreaField/TextAreaField'
import styles from './CommentForm.module.css'

const schema = z.object({ body: z.string().trim().min(1, 'Write something first.') })

type CommentFormProps = {
  label: string
  submitLabel: string
  body?: string
  onSave: (body: string) => Promise<unknown>
  onCancel?: () => void
}

// Adds a comment or reply, or edits one
function CommentForm({
  label,
  submitLabel,
  body = '',
  onSave,
  onCancel,
}: CommentFormProps) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { body },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await onSave(values.body)
      form.reset()
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextAreaField
        label={label}
        rows={3}
        autoFocus={Boolean(onCancel)}
        error={errors.body?.message ?? errors.root?.message}
        {...form.register('body')}
      />
      <div className={styles.actions}>
        <Button type="submit" variant="secondary" disabled={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}

export default CommentForm
