import type { ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import Button from '../../../components/Button/Button'
import styles from './AuthCard.module.css'

type AuthCardProps = {
  title: string
  intro?: string
  formState: Pick<UseFormReturn['formState'], 'errors' | 'isSubmitting'>
  onSubmit: () => void
  submitLabel: string
  children: ReactNode
  footer: ReactNode
}

function AuthCard({
  title,
  intro,
  formState: { errors, isSubmitting },
  onSubmit,
  submitLabel,
  children,
  footer,
}: AuthCardProps) {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{title}</h1>
      {intro && <p className={styles.intro}>{intro}</p>}
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        {children}
        {errors.root && (
          <p role="alert" className={styles.error}>
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Please wait…' : submitLabel}
        </Button>
      </form>
      <div className={styles.footer}>{footer}</div>
    </section>
  )
}

export default AuthCard
