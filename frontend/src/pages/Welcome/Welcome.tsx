import { CircleCheck, FileText, Video } from 'lucide-react'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import styles from './Welcome.module.css'

const lessons = [
  { title: 'What a view does', Icon: Video, type: 'Video', done: true },
  { title: 'URL patterns', Icon: FileText, type: 'PDF', done: true },
  { title: 'Your first template', Icon: Video, type: 'Video', done: false },
  { title: 'Handling forms', Icon: Video, type: 'Video', done: false },
]

const features = [
  {
    title: 'Learn at your own pace',
    text: 'Work through video and PDF lessons, and pick up where you left off.',
  },
  {
    title: 'Teach what you know',
    text: 'Draft a course, arrange it into sections, and publish when it’s ready.',
  },
  {
    title: 'Talk to each other',
    text: 'Comment on a lesson, or message a teacher or student directly.',
  },
]

function Welcome() {
  return (
    <>
      <section className={styles.hero}>
        <div>
          <h1 className={styles.title}>Learn something. Teach something.</h1>
          <p className={styles.lead}>
            Take courses one lesson at a time, or build your own and share it
            with students.
          </p>
          <div className={styles.actions}>
            <ButtonLink to="/register">Create account</ButtonLink>
            <ButtonLink to="/courses" variant="secondary">
              Browse courses
            </ButtonLink>
          </div>
        </div>

        <figure className={styles.course}>
          <figcaption className={styles.courseHeader}>
            <span className={styles.courseLabel}>Example course</span>
            <span className={styles.courseTitle}>Django from scratch</span>
          </figcaption>
          <ol>
            {lessons.map(({ title, Icon, type, done }) => (
              <li key={title} className={styles.lesson}>
                <Icon size={20} aria-label={type} className={styles.type} />
                <span>{title}</span>
                {done && (
                  <CircleCheck
                    size={20}
                    aria-label="Completed"
                    className={styles.done}
                  />
                )}
              </li>
            ))}
          </ol>
        </figure>
      </section>

      <ul className={styles.features}>
        {features.map(({ title, text }) => (
          <li key={title}>
            <h2 className={styles.featureTitle}>{title}</h2>
            <p className={styles.featureText}>{text}</p>
          </li>
        ))}
      </ul>
    </>
  )
}

export default Welcome
