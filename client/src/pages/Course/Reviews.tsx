import { useMutation } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatDate, formatName } from '../../features/courses/format'
import { useReviews } from '../../features/courses/queries'
import {
  addReviewReply,
  deleteReview,
  deleteReviewReply,
} from '../../features/learning/api'
import CommentForm from '../../features/learning/CommentForm/CommentForm'
import PersonLink from '../../features/profile/PersonLink'
import { useAppSelector } from '../../store/store'
import type { CourseDetail, Review, ReviewReply } from '../../types/course'
import styles from './Course.module.css'
import ReviewForm from './ReviewForm'

function Reviews({ course }: { course: CourseDetail }) {
  const { data: reviews, isError, refetch } = useReviews(String(course.id))
  const userId = useAppSelector((state) => state.auth.session?.user.id)
  const { t } = useTranslation()

  if (isError && !reviews)
    return (
      <Message role="alert" title={t('reviews.loadError')}>
        <Button variant="secondary" onClick={() => refetch()}>
          {t('common.tryAgain')}
        </Button>
      </Message>
    )
  if (!reviews) return <p role="status">{t('reviews.loading')}</p>

  // The API takes one review per student
  const canReview =
    course.is_enrolled && !reviews.some(({ student }) => student.id === userId)

  return (
    <>
      {canReview && <ReviewForm courseId={course.id} />}
      {reviews.length === 0 && <p className={styles.muted}>{t('reviews.none')}</p>}
      <ul className={styles.reviews}>
        {reviews.map((review) => (
          <li key={review.id}>
            <ReviewItem course={course} review={review} userId={userId} />
          </li>
        ))}
      </ul>
    </>
  )
}

type ReviewItemProps = { course: CourseDetail; review: Review; userId?: number }

function ReviewItem({ course, review, userId }: ReviewItemProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<'edit' | 'reply' | null>(null)
  const deleting = useMutation({
    mutationFn: () => deleteReview(review.id),
    onError: (error) => toast.error(apiMessage(error)),
  })
  const name = formatName(review.student)
  const isOwn = review.student.id === userId
  const isTeacher = course.teacher.id === userId
  const close = () => setOpen(null)

  if (open === 'edit')
    return <ReviewForm courseId={course.id} review={review} onClose={close} />

  return (
    <div className={styles.review}>
      <img src={review.student.avatar} alt="" />
      <div>
        <p className={styles.name}>
          <PersonLink person={review.student} />
        </p>
        <p className={styles.muted}>
          <span
            role="img"
            aria-label={t('reviews.outOf5', { rating: review.rating })}
            className={styles.rating}
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={16}
                fill="currentColor"
                className={star > review.rating ? styles.off : undefined}
              />
            ))}
          </span>
          {formatDate(review.created_at)}
        </p>
        {review.comment && (
          <p className={styles.description}>
            <bdi>{review.comment}</bdi>
          </p>
        )}
        <div className={styles.actions}>
          {(course.is_enrolled || isTeacher) && (
            <Button
              variant="quiet"
              aria-label={t('common.replyTo', { name })}
              onClick={() => setOpen('reply')}
            >
              {t('common.reply')}
            </Button>
          )}
          {isOwn && (
            <>
              <Button
                variant="quiet"
                aria-label={t('reviews.editOwn')}
                onClick={() => setOpen('edit')}
              >
                {t('common.edit')}
              </Button>
              <Button
                variant="quiet"
                aria-label={t('reviews.deleteOwn')}
                disabled={deleting.isPending}
                onClick={() => {
                  if (window.confirm(t('reviews.confirmDelete'))) deleting.mutate()
                }}
              >
                {t('common.delete')}
              </Button>
            </>
          )}
        </div>
        {open === 'reply' && (
          <CommentForm
            label={t('common.replyTo', { name })}
            submitLabel={t('common.postReply')}
            onSave={async (body) => {
              await addReviewReply(review.id, body)
              close()
            }}
            onCancel={close}
          />
        )}
        {review.replies.length > 0 && (
          <ul className={styles.replies}>
            {review.replies.map((reply) => (
              <li key={reply.id}>
                <ReplyItem
                  reply={reply}
                  canDelete={isTeacher || reply.author.id === userId}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

type ReplyItemProps = { reply: ReviewReply; canDelete: boolean }

function ReplyItem({ reply, canDelete }: ReplyItemProps) {
  const { t } = useTranslation()
  const deleting = useMutation({
    mutationFn: () => deleteReviewReply(reply.id),
    onError: (error) => toast.error(apiMessage(error)),
  })

  return (
    <>
      <p className={styles.name}>
        <PersonLink person={reply.author} />
        <span className={styles.date}>{formatDate(reply.created_at)}</span>
      </p>
      <p className={styles.description}>
        <bdi>{reply.body}</bdi>
      </p>
      {canDelete && (
        <div className={styles.actions}>
          <Button
            variant="quiet"
            aria-label={t('reviews.deleteReplyBy', { name: formatName(reply.author) })}
            disabled={deleting.isPending}
            onClick={() => {
              if (window.confirm(t('reviews.confirmDeleteReply'))) deleting.mutate()
            }}
          >
            {t('common.delete')}
          </Button>
        </div>
      )}
    </>
  )
}

export default Reviews
