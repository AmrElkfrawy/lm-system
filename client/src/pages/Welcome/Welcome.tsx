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
  Plus,
  Send,
  Star,
  Video,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import students from '../../assets/students.webp'
import teaching from '../../assets/teaching.webp'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import { homePath } from '../../features/auth/homePath'
import CourseCard from '../../features/courses/CourseCard/CourseCard'
import { useCategories, useCourses } from '../../features/courses/queries'
import { useAppSelector } from '../../store/store'
import CoursePreview from './CoursePreview'
import Loom from './Loom'
import styles from './Welcome.module.css'

// The text is in the translations, under welcome. The id is also the category's slug.
const topics = [
  { id: 'coding', Icon: CodeXml },
  { id: 'ai', Icon: BrainCircuit },
  { id: 'marketing', Icon: Megaphone },
  { id: 'languages', Icon: Languages },
  { id: 'finance', Icon: ChartCandlestick },
  { id: 'business', Icon: BriefcaseBusiness },
  { id: 'data-science', Icon: ChartPie },
] as const

const features = [
  { id: 'lessons', Icon: Video },
  { id: 'progress', Icon: ListChecks },
  { id: 'previews', Icon: Eye },
  { id: 'comments', Icon: MessagesSquare },
  { id: 'messages', Icon: Send },
  { id: 'reviews', Icon: Star },
] as const

const studentQuestions = ['cost', 'lesson', 'reachTeacher', 'oneAccount'] as const

const questions = {
  visitor: ['browse', ...studentQuestions],
  student: studentQuestions,
  teacher: ['charge', 'drafts', 'reachMe', 'oneAccount'],
} as const

function Welcome() {
  const role = useAppSelector((state) => state.auth.session?.user.role)
  const { t } = useTranslation()
  const { data: categories } = useCategories()
  // The same list as the first page of /courses, so that page then opens at once
  const newest = useCourses({}).data?.results.slice(0, 4) ?? []

  // Admins see the visitor's text, without the account buttons
  const reader = role === 'student' || role === 'teacher' ? role : 'visitor'
  const isTeacher = reader === 'teacher'
  const text = t(`welcome.${reader}`, { returnObjects: true })
  const startTitle = t('welcome.startTitle', { returnObjects: true })

  const actions = (
    <div className={styles.actions}>
      {!role && <ButtonLink to="/register">{t('common.createAccount')}</ButtonLink>}
      {role === 'student' && (
        <ButtonLink to={homePath.student}>{t('common.myCourses')}</ButtonLink>
      )}
      {isTeacher ? (
        <>
          <ButtonLink to="/teach/courses/new">{t('common.newCourse')}</ButtonLink>
          <ButtonLink to={homePath.teacher} variant="secondary">
            {t('common.dashboard')}
          </ButtonLink>
        </>
      ) : (
        <ButtonLink to="/courses" variant="secondary">
          {t('common.browseCourses')}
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

      {!isTeacher && newest.length > 0 && (
        <section className={styles.courses}>
          <div className={styles.coursesTop}>
            <h2 className={styles.heading}>{t('welcome.newestCourses')}</h2>
            <ButtonLink to="/courses" variant="secondary">
              {t('common.browseCourses')}
            </ButtonLink>
          </div>
          <ul className={styles.courseGrid}>
            {newest.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.topics}>
        <h2>{text.topics}</h2>
        <div className={styles.strip}>
          {/* The second copy fills the gap as the first slides away */}
          {[false, true].map((isCopy) => (
            <ul
              key={String(isCopy)}
              aria-label={t('welcome.topicsLabel')}
              aria-hidden={isCopy}
              className={styles.topicList}
            >
              {topics.map(({ id, Icon }) => {
                const category = categories?.find(({ slug }) => slug === id)
                const topic = (
                  <>
                    <Icon size={32} aria-hidden className={styles.icon} />
                    {t(`welcome.topics.${id}`)}
                  </>
                )
                return (
                  <li key={id}>
                    {category ? (
                      <Link
                        to={`/courses?category=${category.id}`}
                        tabIndex={isCopy ? -1 : undefined}
                        className={styles.topic}
                      >
                        {topic}
                      </Link>
                    ) : (
                      <span className={styles.topic}>{topic}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          ))}
        </div>
      </section>

      {!role && <Loom />}

      <section className={styles.band}>
        <div className={styles.split}>
          <div>
            <h2 className={styles.heading}>
              {text.band[0]} <span>{text.band[1]}</span>
            </h2>
            <p className={styles.lead}>{text.bandLead}</p>
            <ButtonLink to="/courses">
              {isTeacher ? t('common.browseCourses') : t('welcome.findCourse')}
            </ButtonLink>
          </div>
          <img
            src={students}
            alt={t('welcome.studentsPhoto')}
            width={1200}
            height={800}
            loading="lazy"
            className={styles.photo}
          />
        </div>
        <ul className={styles.features}>
          {features.map(({ id, Icon }) => (
            <li key={id} className={styles.feature}>
              <Icon size={28} aria-hidden className={styles.icon} />
              <div>
                <h3>{t(`welcome.features.${id}.title`)}</h3>
                <p>
                  {t(`welcome.features.${id}.${isTeacher ? 'teacherText' : 'text'}`)}
                </p>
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
            alt={t('welcome.teachingPhoto')}
            width={1200}
            height={800}
            loading="lazy"
            className={styles.photo}
          />
          <div>
            <h2 className={styles.heading}>{t('welcome.teachTitle')}</h2>
            <p className={styles.lead}>{t('welcome.teachLead')}</p>
            <ul className={styles.points}>
              {t('welcome.teacherPoints', { returnObjects: true }).map((point) => (
                <li key={point}>
                  <Check size={20} aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
            {isTeacher && (
              <ButtonLink to="/teach/courses/new" variant="secondary">
                {t('common.newCourse')}
              </ButtonLink>
            )}
            {!role && (
              <ButtonLink
                to="/register"
                state={{ role: 'teacher' }}
                variant="secondary"
              >
                {t('welcome.startTeaching')}
              </ButtonLink>
            )}
          </div>
        </section>
      )}

      <section className={styles.questions}>
        <h2 className={styles.heading}>{t('welcome.questionsTitle')}</h2>
        <div>
          {questions[reader].map((id) => (
            <details key={id} className={styles.question}>
              <summary>
                {t(`welcome.questions.${id}.question`)}
                <Plus size={20} aria-hidden />
              </summary>
              <p>{t(`welcome.questions.${id}.answer`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.start}>
        <h2 className={styles.heading}>
          {startTitle[0]} <span>{startTitle[1]}</span>
        </h2>
        <p className={styles.lead}>{text.start}</p>
        {actions}
      </section>
    </>
  )
}

export default Welcome
