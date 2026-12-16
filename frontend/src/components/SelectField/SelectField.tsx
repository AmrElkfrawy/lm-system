import { useId, type ComponentProps } from 'react'
import styles from '../TextField/TextField.module.css'

type SelectFieldProps = ComponentProps<'select'> & { label: string }

function SelectField({ label, ...props }: SelectFieldProps) {
  const id = useId()

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <select id={id} className={styles.input} {...props} />
    </div>
  )
}

export default SelectField
