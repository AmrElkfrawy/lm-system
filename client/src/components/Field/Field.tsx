import { useId, type ReactNode } from 'react'
import styles from './Field.module.css'

export type FieldProps = { label: string; hint?: string; error?: string }

type InputProps = {
  id: string
  className: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}

// The label and message shared by text, select and text area fields
function Field({
  label,
  hint,
  error,
  children,
}: FieldProps & { children: (props: InputProps) => ReactNode }) {
  const id = useId()
  const message = error ?? hint

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        className: styles.input,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={error ? styles.error : styles.hint}>
          {message}
        </p>
      )}
    </div>
  )
}

export default Field
