import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Link } from 'react-router'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import { requestChat, useConversations } from '../../features/messaging/api'
import { useAppSelector } from '../../store/store'
import type { Person } from '../../types/course'
import styles from './Course.module.css'

// Opens the chat with this teacher, or asks for one
function MessageTeacher({ teacher }: { teacher: Person }) {
  const role = useAppSelector((state) => state.auth.session?.user.role)
  const { data: conversations } = useConversations()
  const asking = useMutation({
    mutationFn: () => requestChat(teacher.id),
    onSuccess: () =>
      toast.success(`Request sent. You can chat once ${teacher.first_name} accepts.`),
    onError: (error) => toast.error(apiMessage(error)),
  })

  if (role !== 'student' || !conversations) return null
  const chat = conversations.find(
    ({ other_participant }) => other_participant.id === teacher.id,
  )
  return (
    <p className={styles.message}>
      {chat ? (
        <Link to={`/messages/${chat.id}`}>Message {teacher.first_name}</Link>
      ) : (
        <Button
          variant="secondary"
          disabled={asking.isPending || asking.isSuccess}
          onClick={() => asking.mutate()}
        >
          {asking.isSuccess ? 'Request sent' : `Ask to message ${teacher.first_name}`}
        </Button>
      )}
    </p>
  )
}

export default MessageTeacher
