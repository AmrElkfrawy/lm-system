import { CircleCheck, FileText, Pause, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import still from '../../assets/lesson.webp'
import ProgressBar from '../../components/ProgressBar/ProgressBar'
import styles from './CoursePreview.module.css'

// Titles are in the translations, in the same order. No minutes means a PDF.
const lessons = [
  { minutes: 8, Icon: Video },
  { minutes: 6, Icon: Video },
  { minutes: 12, Icon: Video },
  { minutes: 15, Icon: Video },
  { minutes: 0, Icon: FileText },
]
// The lesson after these is the one on the screen
const completed = 2

// A picture of the lesson page, so it has one description and no real controls
function CoursePreview() {
  const { t } = useTranslation()
  const titles = t('welcome.preview.lessons', { returnObjects: true })
  return (
    <div
      role="img"
      aria-label={t('welcome.preview.label', {
        done: completed,
        total: lessons.length,
      })}
      className={styles.preview}
    >
      <div className={styles.screen}>
        <img src={still} alt="" width={1200} height={675} />
        {/* Media controls read left to right in every language */}
        <div className={styles.controls} dir="ltr">
          <Pause size={18} fill="currentColor" />
          <span className={styles.track} />
          4:52 / 12:00
        </div>
      </div>

      <div>
        <p className={styles.course}>{t('welcome.preview.course')}</p>
        <p className={styles.teacher}>{t('welcome.preview.teacher')}</p>
        <ProgressBar
          label={t('common.progress', { done: completed, total: lessons.length })}
          value={completed}
          max={lessons.length}
        />
        <ol className={styles.lessons}>
          {lessons.map(({ minutes, Icon }, index) => (
            <li
              key={index}
              className={index === completed ? styles.current : undefined}
            >
              {index < completed ? (
                <CircleCheck size={20} className={styles.done} />
              ) : (
                <Icon size={20} />
              )}
              <span className={styles.lesson}>{titles[index]}</span>
              <span className={styles.length}>
                {minutes
                  ? t('duration.minutes', { minutes })
                  : t('common.pdf')}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.comments}>
        <div>
          <p className={styles.author}>
            {t('welcome.preview.student')}{' '}
            <span>{t('welcome.preview.asked')}</span>
          </p>
          <p>{t('welcome.preview.question')}</p>
        </div>
        <div className={styles.reply}>
          <p className={styles.author}>
            {t('welcome.preview.teacherName')}{' '}
            <span>{t('welcome.preview.replied')}</span>
          </p>
          <p>{t('welcome.preview.answer')}</p>
        </div>
      </div>
    </div>
  )
}

export default CoursePreview
