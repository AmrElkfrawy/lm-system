import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { emailSchema } from '../../../features/auth/schemas'

type EmailStepProps = { email: string; onSent: (email: string) => void }

function EmailStep({ email, onSent }: EmailStepProps) {
  const form = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/password/forgot/', values)
      onSent(values.email)
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <AuthCard
      title="Reset your password"
      intro="Enter your email and we’ll send you a 6-digit code."
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel="Send code"
      footer={<Link to="/login">Back to log in</Link>}
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        autoFocus
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
    </AuthCard>
  )
}

export default EmailStep
