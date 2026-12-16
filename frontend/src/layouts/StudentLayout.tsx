import { homePath } from '../features/auth/homePath'
import { useAppSelector } from '../store/store'
import AppShell from './AppShell/AppShell'

// Wraps the public pages too, so visitors and students share one header
function StudentLayout() {
  const role = useAppSelector((state) => state.auth.session?.user.role)
  const links = [{ to: '/courses', label: 'Courses' }]
  if (role === 'student')
    links.push(
      { to: homePath.student, label: 'My courses' },
      { to: '/settings', label: 'Settings' },
    )
  if (role === 'teacher') links.push({ to: homePath.teacher, label: 'Teach' })

  return <AppShell home="/" links={links} />
}

export default StudentLayout
