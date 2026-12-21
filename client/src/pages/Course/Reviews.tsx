import { useMutation } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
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

  if (isError && !reviews)
    return (
      <Message role="alert" title="We couldn’t load the reviews">
        <Button variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </Message>
    )
  if (!reviews) return <p role="status">Loading reviews…</p>

  // The API takes one review per student
  const canReview =
    course.is_enrolled && !reviews.some(({ student }) => student.id === userId)

  return (
    <>
      {canReview && <ReviewForm courseId={course.id} />}
      {reviews.length === 0 && <p className={styles.muted}>No reviews yet.</p>}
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
            aria-label={`${review.rating} out of 5`}
            className={styles.rating}
          >
            {Array.from({ length: review.rating }, (_, star) => (
              <Star key={star} size={16} fill="currentColor" />
            ))}
          </span>
          {formatDate(review.created_at)}
        </p>
        {review.comment && <p className={styles.description}>{review.comment}</p>}
        <div className={styles.actions}>
          {(course.is_enrolled || isTeacher) && (
            <Button
              variant="quiet"
              aria-label={`Reply to ${name}`}
              onClick={() => setOpen('reply')}
            >
              Reply
            </Button>
          )}
          {isOwn && (
            <>
              <Button
                variant="quiet"
                aria-label="Edit your review"
                onClick={() => setOpen('edit')}
              >
                Edit
              </Button>
              <Button
                variant="quiet"
                aria-label="Delete your review"
                disabled={deleting.isPending}
                onClick={() => {
                  if (window.confirm('Delete your review?')) deleting.mutate()
                }}
              >
                Delete
              </Button>
            </>
          )}
        </div>
        {open === 'reply' && (
          <CommentForm
            label={`Reply to ${name}`}
            submitLabel="Post reply"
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
      <p className={styles.description}>{reply.body}</p>
      {canDelete && (
        <div className={styles.actions}>
          <Button
            variant="quiet"
            aria-label={`Delete reply by ${formatName(reply.author)}`}
            disabled={deleting.isPending}
            onClick={() => {
              if (window.confirm('Delete this reply?')) deleting.mutate()
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </>
  )
}

export default Reviews
