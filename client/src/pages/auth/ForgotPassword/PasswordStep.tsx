import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { newPasswordSchema } from '../../../features/auth/schemas'

function PasswordStep({ resetToken }: { resetToken: string }) {
  const navigate = useNavigate()
  const form = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { new_password: '', confirm_password: '' },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/password/reset/', {
        reset_token: resetToken,
        ...values,
      })
      toast.success('Password changed. You can log in now.')
      navigate('/login')
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <AuthCard
      title="Choose a new password"
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel="Save password"
      footer={<Link to="/login">Back to log in</Link>}
    >
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        autoFocus
        hint="At least 8 characters, and not a common password."
        error={errors.new_password?.message}
        {...form.register('new_password')}
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirm_password?.message}
        {...form.register('confirm_password')}
      />
    </AuthCard>
  )
}

export default PasswordStep
