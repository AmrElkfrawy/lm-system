import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import Message from '../../components/Message/Message'
import CourseCard from '../../features/courses/CourseCard/CourseCard'
import { PAGE_SIZE, useCategories, useCourses } from '../../features/courses/queries'
import CourseSearch from './CourseSearch'
import styles from './Courses.module.css'

// These match the API's parameter names, so the URL can be passed straight on
const FILTERS = ['search', 'category', 'is_free', 'ordering', 'page']

function Courses() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filters = Object.fromEntries(
    FILTERS.flatMap((name) => {
      const value = params.get(name)
      return value ? [[name, value]] : []
    }),
  )
  const courses = useCourses(filters)
  const { data: categories = [] } = useCategories()

  const choices = [
    {
      name: 'category',
      label: t('teach.category'),
      options: [
        ['', t('catalog.anyCategory')],
        ...categories.map(({ id, name }) => [String(id), name]),
      ],
    },
    {
      name: 'is_free',
      label: t('catalog.price'),
      options: [
        ['', t('catalog.anyPrice')],
        ['true', t('common.free')],
        ['false', t('catalog.paid')],
      ],
    },
    {
      name: 'ordering',
      label: t('catalog.sortBy'),
      options: [
        ['', t('catalog.newest')],
        ['price', t('catalog.priceLow')],
        ['-price', t('catalog.priceHigh')],
      ],
    },
  ]

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    next.delete('page')
    setParams(next)
  }

  function pageLink(page: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    return `?${next}`
  }

  const page = Number(params.get('page')) || 1
  const pageCount = Math.ceil((courses.data?.count ?? 0) / PAGE_SIZE)

  return (
    <section className={styles.page}>
      <h1>{t('common.courses')}</h1>

      <CourseSearch
        value={filters.search ?? ''}
        filters={filters}
        onSearch={(text) => setFilter('search', text)}
      />

      <div className={styles.layout}>
        <div className={styles.filters}>
          {choices.map(({ name, label, options }) => (
            <fieldset key={name} className={styles.filter}>
              <legend>{label}</legend>
              {options.map(([value, text]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={name}
                    checked={(params.get(name) ?? '') === value}
                    onChange={() => setFilter(name, value)}
                  />
                  {text}
                </label>
              ))}
            </fieldset>
          ))}
        </div>

        <div>
          {courses.isPending && <p role="status">{t('catalog.loading')}</p>}

          {courses.isError && (
            <Message role="alert" title={t('catalog.loadError')}>
              <div className={styles.actions}>
                <Button onClick={() => courses.refetch()}>
                  {t('common.tryAgain')}
                </Button>
                <ButtonLink to="/courses" variant="secondary">
                  {t('catalog.showAll')}
                </ButtonLink>
              </div>
            </Message>
          )}

          {courses.isSuccess && courses.data.count === 0 && (
            <Message
              role="status"
              title={t('catalog.none')}
              text={
                Object.keys(filters).length
                  ? t('catalog.noneFiltered')
                  : t('catalog.noneYet')
              }
            >
              {Object.keys(filters).length > 0 && (
                <ButtonLink to="/courses" variant="secondary">
                  {t('catalog.clearFilters')}
                </ButtonLink>
              )}
            </Message>
          )}

          {courses.isSuccess && courses.data.count > 0 && (
            <div aria-busy={courses.isPlaceholderData}>
              <p role="status" className={styles.count}>
                {t('count.course', { count: courses.data.count })}
              </p>
              <ul className={styles.grid}>
                {courses.data.results.map((course) => (
                  <li key={course.id}>
                    <CourseCard course={course} />
                  </li>
                ))}
              </ul>
              {pageCount > 1 && (
                <nav aria-label={t('catalog.pages')} className={styles.pages}>
                  {page > 1 && (
                    <ButtonLink to={pageLink(page - 1)} variant="secondary">
                      {t('catalog.previous')}
                    </ButtonLink>
                  )}
                  <span>{t('catalog.page', { page, count: pageCount })}</span>
                  {page < pageCount && (
                    <ButtonLink to={pageLink(page + 1)} variant="secondary">
                      {t('catalog.next')}
                    </ButtonLink>
                  )}
                </nav>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default Courses
