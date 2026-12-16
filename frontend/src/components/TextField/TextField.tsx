import { useId, type ComponentProps } from 'react'
import styles from './TextField.module.css'

type TextFieldProps = ComponentProps<'input'> & {
  label: string
  hint?: string
  error?: string
}

function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId()
  const message = error ?? hint

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        {...props}
      />
      {message && (
        <p id={`${id}-message`} className={error ? styles.error : styles.hint}>
          {message}
        </p>
      )}
    </div>
  )
}

export default TextField
