import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { showApiErrors } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextField from '../../components/TextField/TextField'
import { sessionChanged } from '../../features/auth/authSlice'
import { deactivateSchema } from '../../features/auth/schemas'
import { useAppDispatch } from '../../store/store'
import styles from './Settings.module.css'

function DeactivateForm() {
  const dispatch = useAppDispatch()
  const form = useForm({
    resolver: zodResolver(deactivateSchema),
    defaultValues: { password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/deactivate/', values)
      toast.success('Account deactivated')
      dispatch(sessionChanged(null))
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextField
        label="Your password"
        type="password"
        autoComplete="current-password"
        hint="To confirm it’s you."
        error={errors.password?.message ?? errors.root?.message}
        {...form.register('password')}
      />
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        Deactivate account
      </Button>
    </form>
  )
}

export default DeactivateForm
