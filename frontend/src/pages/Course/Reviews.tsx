import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { formatName } from '../../features/courses/format'
import { useReviews } from '../../features/courses/queries'
import styles from './Course.module.css'

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

function Reviews({ courseId }: { courseId: string }) {
  const { data: reviews, isError, refetch } = useReviews(courseId)

  if (isError)
    return (
      <Message role="alert" title="We couldn’t load the reviews">
        <Button variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </Message>
    )
  if (!reviews) return <p role="status">Loading reviews…</p>
  if (reviews.length === 0)
    return <p className={styles.muted}>No reviews yet.</p>

  return (
    <ul className={styles.reviews}>
      {reviews.map((review) => (
        <li key={review.id}>
          <p className={styles.reviewer}>{formatName(review.student)}</p>
          <p className={styles.muted}>
            {review.rating} out of 5, {dateFormat.format(new Date(review.created_at))}
          </p>
          {review.comment && (
            <p className={styles.description}>{review.comment}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

export default Reviews
