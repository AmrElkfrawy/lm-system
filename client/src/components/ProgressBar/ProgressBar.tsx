import { CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import styles from './ProgressBar.module.css'

type ProgressBarProps = { done: number; total: number }

// How many of a course's lessons are completed
function ProgressBar({ done, total }: ProgressBarProps) {
  const { t } = useTranslation()
  const isFinished = total > 0 && done === total
  return (
    <label className={isFinished ? styles.finished : styles.progress}>
      {isFinished ? (
        <>
          <CircleCheck size={18} aria-hidden /> {t('common.completed')}
        </>
      ) : (
        t('common.progress', { done, total })
      )}
      {/* A max of 0 is not allowed */}
      <progress value={done} max={total || 1} />
    </label>
  )
}

export default ProgressBar
