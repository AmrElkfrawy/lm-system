import { homePath } from '../features/auth/homePath'
import { useMessagesLink } from '../features/messaging/useLiveMessages'
import { useAppSelector } from '../store/store'
import AppShell, { type NavItem } from './AppShell/AppShell'

// Wraps the public pages too, so visitors and students share one header
function StudentLayout() {
  const role = useAppSelector((state) => state.auth.session?.user.role)
  const messages = useMessagesLink('/messages')
  const links: NavItem[] = [{ to: '/courses', label: 'Courses' }]
  if (role === 'student')
    links.push(
      { to: homePath.student, label: 'My courses' },
      messages,
      { to: '/settings', label: 'Settings' },
    )
  if (role === 'teacher') links.push({ to: homePath.teacher, label: 'Teach' })

  return <AppShell home="/" links={links} />
}

export default StudentLayout
