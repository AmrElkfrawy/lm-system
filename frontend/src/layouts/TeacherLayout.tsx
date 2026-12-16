import { useMessagesLink } from '../features/messaging/useLiveMessages'
import AppShell from './AppShell/AppShell'

function TeacherLayout() {
  const messages = useMessagesLink('/teach/messages')
  return (
    <AppShell
      home="/teach"
      area="Teach"
      links={[
        { to: '/teach', label: 'Dashboard' },
        messages,
        { to: '/teach/settings', label: 'Settings' },
        { to: '/', label: 'Student site' },
      ]}
    />
  )
}

export default TeacherLayout
