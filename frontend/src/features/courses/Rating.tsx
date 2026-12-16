import { Star } from 'lucide-react'
import type { Course } from '../../types/course'
import { formatCount } from './format'
import styles from './Rating.module.css'

type RatingProps = Pick<Course, 'average_rating' | 'reviews_count'>

function Rating({ average_rating, reviews_count }: RatingProps) {
  if (average_rating === null) return <span>No reviews yet</span>
  return (
    <span className={styles.rating}>
      <Star size={16} fill="currentColor" aria-hidden="true" />
      <span>
        {average_rating.toFixed(1)} ({formatCount(reviews_count, 'review')})
      </span>
    </span>
  )
}

export default Rating
