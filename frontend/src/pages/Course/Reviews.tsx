import { useMutation } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatDate } from '../../features/courses/format'
import { useReviews } from '../../features/courses/queries'
import { deleteReview } from '../../features/learning/api'
import PersonLink from '../../features/profile/PersonLink'
import { useAppSelector } from '../../store/store'
import type { CourseDetail, Review } from '../../types/course'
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
            <ReviewItem
              courseId={course.id}
              review={review}
              isOwn={review.student.id === userId}
            />
          </li>
        ))}
      </ul>
    </>
  )
}

type ReviewItemProps = { courseId: number; review: Review; isOwn: boolean }

function ReviewItem({ courseId, review, isOwn }: ReviewItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const deleting = useMutation({
    mutationFn: () => deleteReview(review.id),
    onError: (error) => toast.error(apiMessage(error)),
  })

  if (isEditing)
    return (
      <ReviewForm
        courseId={courseId}
        review={review}
        onClose={() => setIsEditing(false)}
      />
    )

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
        {isOwn && (
          <div className={styles.actions}>
            <Button
              variant="quiet"
              aria-label="Edit your review"
              onClick={() => setIsEditing(true)}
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
          </div>
        )}
      </div>
    </div>
  )
}

export default Reviews
