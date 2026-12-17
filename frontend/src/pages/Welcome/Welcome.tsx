import {
  BrainCircuit,
  BriefcaseBusiness,
  ChartCandlestick,
  ChartPie,
  Check,
  CodeXml,
  Eye,
  Languages,
  ListChecks,
  Megaphone,
  MessagesSquare,
  Palette,
  Plus,
  Send,
  Star,
  Video,
} from 'lucide-react'
import { Navigate } from 'react-router'
import students from '../../assets/students.webp'
import teaching from '../../assets/teaching.webp'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'
import CoursePreview from './CoursePreview'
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
    title: 'Video and PDF lessons',
    text: 'Watch or read, one lesson at a time.',
    Icon: Video,
  },
  {
    title: 'Progress you can see',
    text: 'Mark lessons as done, and always know what comes next.',
    Icon: ListChecks,
  },
  {
    title: 'Free previews',
    text: 'Open a course’s preview lessons before you enroll.',
    Icon: Eye,
  },
  {
    title: 'Comments on every lesson',
    text: 'Ask a question, and hear from the teacher or other students.',
    Icon: MessagesSquare,
  },
  {
    title: 'Direct messages',
    text: 'Ask a teacher to chat, then talk one to one.',
    Icon: Send,
  },
  {
    title: 'Reviews from students',
    text: 'Only students who enrolled in a course can review it.',
    Icon: Star,
  },
]

const teacherPoints = [
  'Upload videos and PDFs, and put them in any order',
  'Set a price, or make the course free',
  'Hear about new students, reviews and comments',
]

const questions = [
  {
    question: 'Can I look around without an account?',
    answer:
      'Yes. You can browse every course, read its reviews, and open any lesson marked as a free preview. To enroll, you need an account.',
  },
  {
    question: 'How much do courses cost?',
    answer:
      'Each teacher sets the price, and a course can be free. You see the price before you enroll.',
  },
  {
    question: 'What is a lesson like?',
    answer:
      'A lesson is a video or a PDF. Mark it as done when you finish, and the course keeps track of what’s left.',
  },
  {
    question: 'How do I reach a teacher?',
    answer:
      'Comment on a lesson once you’re enrolled, or ask to message them from the course page. The chat opens when they accept.',
  },
  {
    question: 'Can I learn and teach with the same account?',
    answer:
      'An account is for one or the other, and you choose when you sign up. To do both, create a second account with another email.',
  },
]

function Welcome() {
  const role = useAppSelector((state) => state.auth.session?.user.role)

  // Students and teachers have their own home. For admins, this page is home.
  if (role && role !== 'admin') return <Navigate to={homePath[role]} replace />

  const actions = (
    <div className={styles.actions}>
      {!role && <ButtonLink to="/register">Create account</ButtonLink>}
      <ButtonLink to="/courses" variant="secondary">
        Browse courses
      </ButtonLink>
    </div>
  )

  return (
    <>
      <section className={styles.hero}>
        <h1 className={styles.title}>
          Learn something. <span>Teach something.</span>
        </h1>
        <p className={styles.lead}>
          Take courses one lesson at a time, or build your own and share it with
          students.
        </p>
        {actions}
      </section>

      <CoursePreview />

      <section className={styles.topics}>
        <h2>Topics to learn or teach</h2>
        <div className={styles.strip}>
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
                  <Icon size={32} aria-hidden className={styles.icon} />
                  {name}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      <section className={styles.band}>
        <div className={styles.split}>
          <div>
            <h2 className={styles.heading}>
              Learn <span>at your own pace.</span>
            </h2>
            <p className={styles.lead}>
              Work through video and PDF lessons, and pick up where you left off.
            </p>
            <ButtonLink to="/courses">Find a course</ButtonLink>
          </div>
          <img
            src={students}
            alt="Three people laughing together around a table with laptops"
            width={1200}
            height={800}
            loading="lazy"
            className={styles.photo}
          />
        </div>
        <ul className={styles.features}>
          {features.map(({ title, text, Icon }) => (
            <li key={title} className={styles.feature}>
              <Icon size={28} aria-hidden className={styles.icon} />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.teach}>
        <img
          src={teaching}
          alt="Two people sketching out ideas on a large chalkboard"
          width={1200}
          height={800}
          loading="lazy"
          className={styles.photo}
        />
        <div>
          <h2 className={styles.heading}>Teach what you know.</h2>
          <p className={styles.lead}>
            Draft a course, arrange it into sections, and publish when it’s
            ready.
          </p>
          <ul className={styles.points}>
            {teacherPoints.map((point) => (
              <li key={point}>
                <Check size={20} aria-hidden />
                {point}
              </li>
            ))}
          </ul>
          {!role && (
            <ButtonLink
              to="/register"
              state={{ role: 'teacher' }}
              variant="secondary"
            >
              Start teaching
            </ButtonLink>
          )}
        </div>
      </section>

      <section className={styles.questions}>
        <h2 className={styles.heading}>Good questions.</h2>
        <div>
          {questions.map(({ question, answer }) => (
            <details key={question} className={styles.question}>
              <summary>
                {question}
                <Plus size={20} aria-hidden />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.start}>
        <h2 className={styles.heading}>
          Start <span>with one lesson.</span>
        </h2>
        <p className={styles.lead}>
          Find a course you like, or publish the one you wish you’d had.
        </p>
        {actions}
      </section>
    </>
  )
}

export default Welcome
