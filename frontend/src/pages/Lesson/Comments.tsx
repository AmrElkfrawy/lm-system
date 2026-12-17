import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatDate, formatName } from '../../features/courses/format'
import {
  addComment,
  deleteComment,
  editComment,
  useComments,
} from '../../features/learning/api'
import CommentForm from '../../features/learning/CommentForm/CommentForm'
import PersonLink from '../../features/profile/PersonLink'
import { useAppSelector } from '../../store/store'
import type { Comment, CourseDetail } from '../../types/course'
import styles from './Lesson.module.css'

type CommentsProps = { course: CourseDetail; lessonId: number }

function Comments({ course, lessonId }: CommentsProps) {
  const { data: comments, isError, refetch } = useComments(lessonId)
  const userId = useAppSelector((state) => state.auth.session?.user.id)
  const isTeacher = course.teacher.id === userId
  const canComment = course.is_enrolled || isTeacher

  return (
    <section className={styles.comments}>
      <h2>Comments</h2>
      {canComment ? (
        <CommentForm
          label="Add a comment"
          submitLabel="Post comment"
          onSave={(body) => addComment(lessonId, body)}
        />
      ) : (
        <p className={styles.muted}>Enroll in the course to join in.</p>
      )}

      {isError && !comments ? (
        <Message role="alert" title="We couldn’t load the comments">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !comments ? (
        <p role="status">Loading comments…</p>
      ) : (
        <ul>
          {comments.map((comment) => (
            <li key={comment.id}>
              <CommentItem
                comment={comment}
                userId={userId}
                isTeacher={isTeacher}
                canReply={canComment}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

type CommentItemProps = {
  comment: Comment
  userId?: number
  isTeacher: boolean
  canReply: boolean
}

function CommentItem({ comment, userId, isTeacher, canReply }: CommentItemProps) {
  const [open, setOpen] = useState<'edit' | 'reply' | null>(null)
  const deleting = useMutation({
    mutationFn: () => deleteComment(comment),
    onError: (error) => toast.error(apiMessage(error)),
  })
  const name = formatName(comment.author)
  const isOwn = comment.author.id === userId
  const close = () => setOpen(null)

  function onDelete() {
    const question = comment.replies.length
      ? 'Delete this comment and all its replies?'
      : 'Delete this comment?'
    if (window.confirm(question)) deleting.mutate()
  }

  return (
    <>
      <p className={styles.author}>
        <PersonLink person={comment.author} />
        <span className={styles.muted}>{formatDate(comment.created_at)}</span>
      </p>
      {open === 'edit' ? (
        <CommentForm
          label="Edit your comment"
          submitLabel="Save comment"
          body={comment.body}
          onSave={async (body) => {
            await editComment(comment, body)
            close()
          }}
          onCancel={close}
        />
      ) : (
        <>
          <p className={styles.body}>{comment.body}</p>
          <div className={styles.commentActions}>
            {canReply && (
              <Button
                variant="quiet"
                aria-label={`Reply to ${name}`}
                onClick={() => setOpen('reply')}
              >
                Reply
              </Button>
            )}
            {isOwn && (
              <Button
                variant="quiet"
                aria-label="Edit your comment"
                onClick={() => setOpen('edit')}
              >
                Edit
              </Button>
            )}
            {(isOwn || isTeacher) && (
              <Button
                variant="quiet"
                aria-label={`Delete comment by ${name}`}
                disabled={deleting.isPending}
                onClick={onDelete}
              >
                Delete
              </Button>
            )}
          </div>
        </>
      )}
      {open === 'reply' && (
        <CommentForm
          label={`Reply to ${name}`}
          submitLabel="Post reply"
          onSave={async (body) => {
            await addComment(comment.lesson, body, comment.id)
            close()
          }}
          onCancel={close}
        />
      )}
      {comment.replies.length > 0 && (
        <ul className={styles.replies}>
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              {/* The API allows one level of replies */}
              <CommentItem
                comment={reply}
                userId={userId}
                isTeacher={isTeacher}
                canReply={false}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Comments
