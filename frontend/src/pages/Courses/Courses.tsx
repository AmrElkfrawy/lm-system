import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import Button from '../../components/Button/Button'
import ButtonLink from '../../components/ButtonLink/ButtonLink'
import Message from '../../components/Message/Message'
import SelectField from '../../components/SelectField/SelectField'
import TextField from '../../components/TextField/TextField'
import CourseCard from '../../features/courses/CourseCard/CourseCard'
import { formatCount } from '../../features/courses/format'
import {
  PAGE_SIZE,
  useCategories,
  useCourses,
} from '../../features/courses/queries'
import styles from './Courses.module.css'

// These match the API's parameter names, so the URL can be passed straight on
const FILTERS = ['search', 'category', 'is_free', 'ordering', 'page']

function Courses() {
  const [params, setParams] = useSearchParams()
  const filters = Object.fromEntries(
    FILTERS.flatMap((name) => {
      const value = params.get(name)
      return value ? [[name, value]] : []
    }),
  )
  const courses = useCourses(filters)
  const categories = useCategories()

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

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFilter('search', String(data.get('search')).trim())
  }

  const selectProps = (name: string) => ({
    value: params.get(name) ?? '',
    onChange: (event: { target: { value: string } }) =>
      setFilter(name, event.target.value),
  })

  const page = Number(params.get('page')) || 1
  const pageCount = Math.ceil((courses.data?.count ?? 0) / PAGE_SIZE)

  return (
    <section className={styles.page}>
      <h1>Courses</h1>

      <div className={styles.filters}>
        <form role="search" className={styles.search} onSubmit={onSearch}>
          <TextField
            // Start over when the URL changes, such as with the back button
            key={filters.search}
            label="Search"
            name="search"
            type="search"
            defaultValue={filters.search}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
        <SelectField label="Category" {...selectProps('category')}>
          <option value="">All categories</option>
          {categories.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Price" {...selectProps('is_free')}>
          <option value="">Any price</option>
          <option value="true">Free</option>
          <option value="false">Paid</option>
        </SelectField>
        <SelectField label="Sort by" {...selectProps('ordering')}>
          <option value="">Newest</option>
          <option value="price">Price: low to high</option>
          <option value="-price">Price: high to low</option>
        </SelectField>
      </div>

      {courses.isPending && <p role="status">Loading courses…</p>}

      {courses.isError && (
        <Message role="alert" title="We couldn’t load the courses">
          <div className={styles.actions}>
            <Button onClick={() => courses.refetch()}>Try again</Button>
            <ButtonLink to="/courses" variant="secondary">
              Show all courses
            </ButtonLink>
          </div>
        </Message>
      )}

      {courses.isSuccess && courses.data.count === 0 && (
        <Message
          role="status"
          title="No courses found"
          text={
            Object.keys(filters).length
              ? 'Try a different search or remove a filter.'
              : 'Courses will appear here once teachers publish them.'
          }
        >
          {Object.keys(filters).length > 0 && (
            <ButtonLink to="/courses" variant="secondary">
              Clear filters
            </ButtonLink>
          )}
        </Message>
      )}

      {courses.isSuccess && courses.data.count > 0 && (
        <div aria-busy={courses.isPlaceholderData}>
          <p role="status" className={styles.count}>
            {formatCount(courses.data.count, 'course')}
          </p>
          <ul className={styles.grid}>
            {courses.data.results.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <nav aria-label="Pages" className={styles.pages}>
              {page > 1 && (
                <ButtonLink to={pageLink(page - 1)} variant="secondary">
                  Previous
                </ButtonLink>
              )}
              <span>
                Page {page} of {pageCount}
              </span>
              {page < pageCount && (
                <ButtonLink to={pageLink(page + 1)} variant="secondary">
                  Next
                </ButtonLink>
              )}
            </nav>
          )}
        </div>
      )}
    </section>
  )
}

export default Courses
