import AppShell from './AppShell/AppShell'

const links = [
  { to: '/teach', label: 'Dashboard' },
  { to: '/teach/settings', label: 'Settings' },
  { to: '/', label: 'Student site' },
]

function TeacherLayout() {
  return <AppShell home="/teach" area="Teach" links={links} />
}

export default TeacherLayout
