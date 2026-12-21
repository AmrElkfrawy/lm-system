import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import type { Lesson } from '../../types/course'
import styles from './Lesson.module.css'

type LessonFileProps = { lesson: Lesson; onEnded: () => void }

function LessonFile({ lesson, onEnded }: LessonFileProps) {
  const { t } = useTranslation()
  const [cannotPlay, setCannotPlay] = useState(false)
  const { content_url: url, content_type: type } = lesson

  if (!url)
    return (
      <div className={styles.file}>
        <p>{t('lesson.noFile')}</p>
      </div>
    )

  if (type === 'video' && !cannotPlay)
    return (
      <video
        className={styles.video}
        src={url}
        controls
        preload="metadata"
        aria-label={lesson.title}
        onEnded={onEnded}
        onError={() => setCannotPlay(true)}
      />
    )

  // A new tab, because phones can't show a PDF inside a page
  return (
    <div className={styles.file}>
      {cannotPlay && <p role="alert">{t('lesson.cannotPlay')}</p>}
      <ButtonLink to={url} target="_blank" rel="noreferrer" variant="secondary">
        {cannotPlay ? t('lesson.openVideo') : t('lesson.openPdf')}
      </ButtonLink>
    </div>
  )
}

export default LessonFile
