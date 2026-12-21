import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { createCourse } from '../../../features/teaching/api'
import CourseForm from '../../../features/teaching/CourseForm/CourseForm'
import styles from './NewCourse.module.css'

function NewCourse() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <section className={styles.page}>
      <Link to="/teach">{t('common.yourCourses')}</Link>
      <h1>{t('common.newCourse')}</h1>
      <p className={styles.intro}>{t('teach.newIntro')}</p>
      <div className={styles.details}>
        <CourseForm
          submitLabel={t('teach.createDraft')}
          onSave={async (values) => {
            const { id } = await createCourse(values)
            navigate(`/teach/courses/${id}`, { replace: true })
          }}
        />
      </div>
    </section>
  )
}

export default NewCourse
