import type { ComponentProps } from 'react'
import Field, { type FieldProps } from '../Field/Field'

function SelectField({
  label,
  hint,
  error,
  ...props
}: ComponentProps<'select'> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(field) => <select {...field} {...props} />}
    </Field>
  )
}

export default SelectField
