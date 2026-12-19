import { CircleCheck, FileText, Pause, Video } from 'lucide-react'
import still from '../../assets/lesson.webp'
import ProgressBar from '../../components/ProgressBar/ProgressBar'
import styles from './CoursePreview.module.css'

const lessons = [
  { title: 'What AI can and can’t do', length: '8 min', Icon: Video },
  { title: 'Words you’ll hear a lot', length: '6 min', Icon: Video },
  { title: 'How a model learns', length: '12 min', Icon: Video },
  { title: 'Write your first prompt', length: '15 min', Icon: Video },
  { title: 'Practice sheet', length: 'PDF', Icon: FileText },
]
// The lesson after these is the one on the screen
const completed = 2

// A picture of the lesson page, so it has one description and no real controls
function CoursePreview() {
  return (
    <div
      role="img"
      aria-label={`A course on Learnloom: a video lesson, a list with ${completed} of ${lessons.length} lessons completed, and a question answered by the teacher`}
      className={styles.preview}
    >
      <div className={styles.screen}>
        <img src={still} alt="" width={1200} height={675} />
        <div className={styles.controls}>
          <Pause size={18} fill="currentColor" />
          <span className={styles.track} />
          4:52 / 12:00
        </div>
      </div>

      <div>
        <p className={styles.course}>Intro to AI</p>
        <p className={styles.teacher}>By Layla Hassan</p>
        <ProgressBar
          label={`${completed} of ${lessons.length} completed`}
          value={completed}
          max={lessons.length}
        />
        <ol className={styles.lessons}>
          {lessons.map(({ title, length, Icon }, index) => (
            <li
              key={title}
              className={index === completed ? styles.current : undefined}
            >
              {index < completed ? (
                <CircleCheck size={20} className={styles.done} />
              ) : (
                <Icon size={20} />
              )}
              <span className={styles.lesson}>{title}</span>
              <span className={styles.length}>{length}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.comments}>
        <div>
          <p className={styles.author}>
            Nour Adel <span>asked</span>
          </p>
          <p>Layla, does it keep learning while I use it?</p>
        </div>
        <div className={styles.reply}>
          <p className={styles.author}>
            Layla Hassan <span>replied</span>
          </p>
          <p>
            Usually not. Most models are trained first, then stay the same while
            you use them.
          </p>
        </div>
      </div>
    </div>
  )
}

export default CoursePreview
