import { zodResolver } from '@hookform/resolvers/zod'
import { Star } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { showApiErrors } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextAreaField from '../../components/TextAreaField/TextAreaField'
import { saveReview } from '../../features/learning/api'
import { say } from '../../i18n'
import type { Review } from '../../types/course'
import styles from './Course.module.css'

const schema = z.object({
  rating: z.string().min(1, say('validation.rating')),
  comment: z.string().trim(),
})

type ReviewFormProps = {
  courseId: number
  review?: Review
  onClose?: () => void
}

function ReviewForm({ courseId, review, onClose }: ReviewFormProps) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      rating: review ? String(review.rating) : '',
      comment: review?.comment ?? '',
    },
  })
  const { errors, isSubmitting } = form.formState
  const rating = Number(useWatch({ control: form.control, name: 'rating' }))

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveReview(courseId, values, review?.id)
      onClose?.()
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <fieldset
        className={styles.stars}
        aria-describedby={errors.rating && 'rating-error'}
      >
        <legend>{t('reviews.yourRating')}</legend>
        {[1, 2, 3, 4, 5].map((stars) => (
          <label key={stars} className={stars <= rating ? styles.filled : undefined}>
            <input
              type="radio"
              value={stars}
              aria-label={t('count.star', { count: stars })}
              {...form.register('rating')}
            />
            <Star
              size={28}
              fill={stars <= rating ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </label>
        ))}
        {errors.rating && (
          <p id="rating-error" role="alert" className={styles.error}>
            {errors.rating.message}
          </p>
        )}
      </fieldset>
      <TextAreaField
        label={t('reviews.yourReview')}
        error={errors.comment?.message}
        {...form.register('comment')}
      />
      {errors.root && (
        <p role="alert" className={styles.error}>
          {errors.root.message}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="secondary" disabled={isSubmitting}>
          {review ? t('reviews.save') : t('reviews.post')}
        </Button>
        {onClose && (
          <Button variant="quiet" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        )}
      </div>
    </form>
  )
}

export default ReviewForm
