import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Course } from '../../types/course'
import styles from './Rating.module.css'

type RatingProps = Pick<Course, 'average_rating' | 'reviews_count'>

function Rating({ average_rating, reviews_count }: RatingProps) {
  const { t } = useTranslation()
  if (average_rating === null) return <span>{t('catalog.noRating')}</span>
  return (
    <span className={styles.rating}>
      <Star size={16} fill="currentColor" aria-hidden="true" />
      <span>
        {average_rating.toFixed(1)} ({t('count.review', { count: reviews_count })})
      </span>
    </span>
  )
}

export default Rating
