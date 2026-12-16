import type { ComponentProps } from 'react'
import Field, { type FieldProps } from '../Field/Field'

function TextField({
  label,
  hint,
  error,
  ...props
}: ComponentProps<'input'> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(field) => <input {...field} {...props} />}
    </Field>
  )
}

export default TextField
