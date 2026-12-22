import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()

  return (
    <section className={styles.comments}>
      <h2>{t('comments.title')}</h2>
      {canComment ? (
        <CommentForm
          label={t('comments.add')}
          submitLabel={t('comments.post')}
          onSave={(body) => addComment(lessonId, body)}
        />
      ) : (
        <p className={styles.muted}>{t('comments.enrollToJoin')}</p>
      )}

      {isError && !comments ? (
        <Message role="alert" title={t('comments.loadError')}>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.tryAgain')}
          </Button>
        </Message>
      ) : !comments ? (
        <p role="status">{t('comments.loading')}</p>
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
  const { t } = useTranslation()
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
      ? t('comments.confirmDeleteAll')
      : t('comments.confirmDelete')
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
          label={t('comments.editOwn')}
          submitLabel={t('comments.save')}
          body={comment.body}
          onSave={async (body) => {
            await editComment(comment, body)
            close()
          }}
          onCancel={close}
        />
      ) : (
        <>
          <p className={styles.body}>
            <bdi>{comment.body}</bdi>
          </p>
          <div className={styles.commentActions}>
            {canReply && (
              <Button
                variant="quiet"
                aria-label={t('common.replyTo', { name })}
                onClick={() => setOpen('reply')}
              >
                {t('common.reply')}
              </Button>
            )}
            {isOwn && (
              <Button
                variant="quiet"
                aria-label={t('comments.editOwn')}
                onClick={() => setOpen('edit')}
              >
                {t('common.edit')}
              </Button>
            )}
            {(isOwn || isTeacher) && (
              <Button
                variant="quiet"
                aria-label={t('comments.deleteBy', { name })}
                disabled={deleting.isPending}
                onClick={onDelete}
              >
                {t('common.delete')}
              </Button>
            )}
          </div>
        </>
      )}
      {open === 'reply' && (
        <CommentForm
          label={t('common.replyTo', { name })}
          submitLabel={t('common.postReply')}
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
