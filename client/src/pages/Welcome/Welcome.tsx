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
import students from '../../assets/students.webp'
import teaching from '../../assets/teaching.webp'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import { homePath } from '../../features/auth/homePath'
import { useAppSelector } from '../../store/store'
import CoursePreview from './CoursePreview'
import styles from './Welcome.module.css'

const copy = {
  // Admins see this too, without the account buttons
  visitor: {
    title: ['Learn something.', 'Teach something.'],
    lead: 'Take courses one lesson at a time, or build your own and share it with students.',
    topics: 'Topics to learn or teach',
    band: ['Learn', 'at your own pace.'],
    bandLead:
      'Work through video and PDF lessons, and pick up where you left off.',
    start: 'Find a course you like, or publish the one you wish you’d had.',
  },
  student: {
    title: ['Learn something', 'new today.'],
    lead: 'Pick up where you left off, or find your next course.',
    topics: 'Topics to learn',
    band: ['Learn', 'at your own pace.'],
    bandLead:
      'Work through video and PDF lessons, and pick up where you left off.',
    start: 'Open a course you’re taking, or find a new one you like.',
  },
  teacher: {
    title: ['Teach something', 'new today.'],
    lead: 'Build your next course one lesson at a time, and share it with students.',
    topics: 'Topics to teach',
    band: ['Students learn', 'at their own pace.'],
    bandLead:
      'They work through your video and PDF lessons, and pick up where they left off.',
    start: 'Publish the course you wish you’d had.',
  },
}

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
    teacherText: 'Use both in one course, in any order.',
    Icon: Video,
  },
  {
    title: 'Progress tracking',
    text: 'Mark lessons as done, and always know what comes next.',
    teacherText: 'Students mark lessons as done, and know what comes next.',
    Icon: ListChecks,
  },
  {
    title: 'Free previews',
    text: 'Open a course’s preview lessons before you enroll.',
    teacherText: 'Let people open a few lessons before they enroll.',
    Icon: Eye,
  },
  {
    title: 'Comments on every lesson',
    text: 'Ask a question, and hear from the teacher or other students.',
    teacherText: 'Students ask, and you or their classmates answer.',
    Icon: MessagesSquare,
  },
  {
    title: 'Direct messages',
    text: 'Ask a teacher to chat, then talk one to one.',
    teacherText: 'Students ask to chat, and you choose who to accept.',
    Icon: Send,
  },
  {
    title: 'Reviews from students',
    text: 'Only students who enrolled in a course can review it.',
    teacherText: 'Only students who enrolled in your course can review it.',
    Icon: Star,
  },
]

const teacherPoints = [
  'Upload videos and PDFs, and put them in any order',
  'Set a price, or make the course free',
  'Hear about new students, reviews and comments',
]

const oneAccount = {
  question: 'Can I learn and teach with the same account?',
  answer:
    'An account is for one or the other, and you choose when you sign up. To do both, create a second account with another email.',
}

const studentQuestions = [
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
  oneAccount,
]

const questions = {
  visitor: [
    {
      question: 'Can I look around without an account?',
      answer:
        'Yes. You can browse every course, read its reviews, and open any lesson marked as a free preview. To enroll, you need an account.',
    },
    ...studentQuestions,
  ],
  student: studentQuestions,
  teacher: [
    {
      question: 'How much can I charge?',
      answer:
        'You set the price of each course. It can be free, or cost $0.50 or more. Students see the price before they enroll.',
    },
    {
      question: 'Who can see my course before I publish it?',
      answer:
        'Only you and the site’s admins. Students can find it once you publish it.',
    },
    {
      question: 'How do students reach me?',
      answer:
        'They comment on a lesson once they’re enrolled, or ask to message you from the course page. The chat opens when you accept.',
    },
    oneAccount,
  ],
}

function Welcome() {
  const role = useAppSelector((state) => state.auth.session?.user.role)

  const reader = role === 'student' || role === 'teacher' ? role : 'visitor'
  const isTeacher = reader === 'teacher'
  const text = copy[reader]

  const actions = (
    <div className={styles.actions}>
      {!role && <ButtonLink to="/register">Create account</ButtonLink>}
      {role === 'student' && (
        <ButtonLink to={homePath.student}>My courses</ButtonLink>
      )}
      {isTeacher ? (
        <>
          <ButtonLink to="/teach/courses/new">New course</ButtonLink>
          <ButtonLink to={homePath.teacher} variant="secondary">
            Dashboard
          </ButtonLink>
        </>
      ) : (
        <ButtonLink to="/courses" variant="secondary">
          Browse courses
        </ButtonLink>
      )}
    </div>
  )

  return (
    <>
      <section className={styles.hero}>
        <h1 className={styles.title}>
          {text.title[0]} <span>{text.title[1]}</span>
        </h1>
        <p className={styles.lead}>{text.lead}</p>
        {actions}
      </section>

      <CoursePreview />

      <section className={styles.topics}>
        <h2>{text.topics}</h2>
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
              {text.band[0]} <span>{text.band[1]}</span>
            </h2>
            <p className={styles.lead}>{text.bandLead}</p>
            <ButtonLink to="/courses">
              {isTeacher ? 'Browse courses' : 'Find a course'}
            </ButtonLink>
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
          {features.map(({ title, text, teacherText, Icon }) => (
            <li key={title} className={styles.feature}>
              <Icon size={28} aria-hidden className={styles.icon} />
              <div>
                <h3>{title}</h3>
                <p>{isTeacher ? teacherText : text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* A student account can’t teach */}
      {role !== 'student' && (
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
            {isTeacher && (
              <ButtonLink to="/teach/courses/new" variant="secondary">
                New course
              </ButtonLink>
            )}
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
      )}

      <section className={styles.questions}>
        <h2 className={styles.heading}>Good questions.</h2>
        <div>
          {questions[reader].map(({ question, answer }) => (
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
        <p className={styles.lead}>{text.start}</p>
        {actions}
      </section>
    </>
  )
}

export default Welcome
