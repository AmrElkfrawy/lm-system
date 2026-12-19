import type { ComponentProps } from 'react'
import Field, { type FieldProps } from '../Field/Field'

function TextAreaField({
  label,
  hint,
  error,
  ...props
}: ComponentProps<'textarea'> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(field) => <textarea rows={4} {...field} {...props} />}
    </Field>
  )
}

export default TextAreaField
