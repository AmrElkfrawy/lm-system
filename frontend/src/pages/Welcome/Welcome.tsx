import {
  BrainCircuit,
  BriefcaseBusiness,
  ChartCandlestick,
  ChartPie,
  CodeXml,
  Languages,
  Megaphone,
  Palette,
} from 'lucide-react'
import { Navigate } from 'react-router'
import students from '../../assets/students.webp'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'
import styles from './Welcome.module.css'

const topics = [
  { name: 'Coding', Icon: CodeXml },
  { name: 'AI', Icon: BrainCircuit },
  { name: 'Marketing', Icon: Megaphone },
  { name: 'Languages', Icon: Languages },
  { name: 'Finance', Icon: ChartCandlestick },
  { name: 'Design', Icon: Palette },
  { name: 'Business', Icon: BriefcaseBusiness },
  { name: 'Data Science', Icon: ChartPie },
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
  const role = useAppSelector((state) => state.auth.session?.user.role)

  // Students and teachers have their own home. For admins, this page is home.
  if (role && role !== 'admin') return <Navigate to={homePath[role]} replace />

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
            {!role && <ButtonLink to="/register">Create account</ButtonLink>}
            <ButtonLink to="/courses" variant="secondary">
              Browse courses
            </ButtonLink>
          </div>
        </div>

        <img
          src={students}
          alt="Three people laughing together around a table with laptops"
          width={1200}
          height={800}
          className={styles.photo}
        />
      </section>

      <div className={styles.topics}>
        {/* The second copy fills the gap as the first slides away */}
        {[false, true].map((isCopy) => (
          <ul
            key={String(isCopy)}
            aria-label="Topics"
            aria-hidden={isCopy}
            className={styles.topicList}
          >
            {topics.map(({ name, Icon }) => (
              <li key={name} className={styles.topic}>
                <Icon size={32} aria-hidden className={styles.topicIcon} />
                {name}
              </li>
            ))}
          </ul>
        ))}
      </div>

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
