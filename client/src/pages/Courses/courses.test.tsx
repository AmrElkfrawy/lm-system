import { cleanup, fireEvent, screen } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { formatDuration, formatPrice } from '../../features/courses/format'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'

const course = {
  id: 7,
  title: 'Intro to Python',
  description: 'Learn the basics.',
  teacher: { id: 2, first_name: 'Tara', last_name: 'Teacher' },
  category: null,
  thumbnail: null,
  price: '49.99',
  is_free: false,
  status: 'published',
  average_rating: 4.5,
  reviews_count: 2,
  students_count: 12,
}
const lesson = {
  id: 1,
  title: 'Variables',
  content_type: 'video',
  duration_seconds: 600,
  is_free: true,
}

let listParams: Record<string, string>[]
let respond: (config: InternalAxiosRequestConfig) => [number, unknown]

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  if (config.url === '/courses/') listParams.push(config.params)
  const [status, data] = respond(config)
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

beforeEach(() => {
  listParams = []
  respond = ({ url, headers }) => {
    if (url === '/courses/') return [200, { count: 30, results: [course] }]
    if (url === '/categories/') return [200, [{ id: 3, name: 'Coding', slug: 'coding' }]]
    if (url === '/courses/7/reviews/') return [200, []]
    if (url === '/courses/7/')
      return [
        200,
        {
          ...course,
          is_enrolled: Boolean(headers.get('Authorization')),
          sections: [{ id: 1, title: 'Start here', lessons: [lesson] }],
        },
      ]
    return [404, { detail: 'Not found.' }]
  }
  store.dispatch(sessionChanged(null))
  queryClient.clear()
})
afterEach(cleanup)

const searchBox = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Search' })

test('filters are sent to the API, and changing one goes back to page 1', async () => {
  openApp('/courses?page=2&search=python&utm=ad')
  await screen.findByText('Page 2 of 3')
  expect(listParams.at(-1)).toEqual({ search: 'python', page: '2', page_size: '12' })
  expect(searchBox().value).toBe('python')

  fireEvent.click(screen.getByRole('radio', { name: 'Free' }))
  await screen.findByText('Page 1 of 3')
  expect(listParams.at(-1)).toEqual({ search: 'python', is_free: 'true', page_size: '12' })

  fireEvent.click(screen.getByRole('link', { name: 'Next' }))
  await screen.findByText('Page 2 of 3')
  expect(listParams.at(-1)).toMatchObject({ is_free: 'true', page: '2' })

  fireEvent.click(screen.getByRole('radio', { name: 'Coding' }))
  await screen.findByText('Page 1 of 3')
  expect(listParams.at(-1)).toMatchObject({ category: '3', is_free: 'true' })
})

test('typing suggests titles with one request, and a click or Enter searches', async () => {
  openApp('/courses?is_free=false')
  await screen.findByText('30 courses')
  const suggested = () => listParams.filter((params) => params.title__icontains)
  const type = (value: string) => fireEvent.change(searchBox(), { target: { value } })

  for (const text of ['p', 'py', 'pyt']) type(text)
  fireEvent.click(await screen.findByRole('option', { name: 'Intro to Python' }))
  expect(suggested()).toEqual([
    { title__icontains: 'pyt', is_free: 'false', page_size: '6' },
  ])
  expect(searchBox().value).toBe('Intro to Python')
  expect(screen.queryByRole('option', { name: 'Intro to Python' })).toBeNull()
  await vi.waitFor(() =>
    expect(listParams.at(-1)).toMatchObject({ search: 'Intro to Python' }),
  )

  // Arrow keys pick a suggestion, and Enter without one searches the typed text
  type('intro')
  await screen.findByRole('option', { name: 'Intro to Python' })
  fireEvent.submit(searchBox().form!)
  await vi.waitFor(() => expect(listParams.at(-1)).toMatchObject({ search: 'intro' }))
  type('pyth')
  await screen.findByRole('option', { name: 'Intro to Python' })
  fireEvent.keyDown(searchBox(), { key: 'ArrowDown' })
  fireEvent.submit(searchBox().form!)
  expect(searchBox().value).toBe('Intro to Python')
})

test('an empty result offers to clear the filters', async () => {
  respond = ({ url }) => [200, url === '/courses/' ? { count: 0, results: [] } : []]
  openApp('/courses?search=nothing')
  await screen.findByText('No courses found')
  expect(screen.getByRole('link', { name: 'Clear filters' })).toBeTruthy()
})

test('cards and the course page say how many students joined', async () => {
  openApp('/courses')
  expect((await screen.findByRole('article')).textContent).toContain(
    '4.5 (2 reviews) · 12 students',
  )
  cleanup()
  openApp('/courses/7')
  expect((await screen.findByText(/12 students/)).textContent).toBe(
    '4.5 (2 reviews) · 12 students',
  )
})

test('a failed list can be tried again', async () => {
  const working = respond
  respond = () => [400, { detail: 'Bad filter.' }]
  openApp('/courses')
  await screen.findByText('We couldn’t load the courses')
  respond = working
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('link', { name: 'Intro to Python' })
})

test('the course page shows the outline and price', async () => {
  openApp('/courses/7')
  await screen.findByRole('heading', { level: 1, name: 'Intro to Python' })
  expect(screen.getByText('$49.99')).toBeTruthy()
  expect(screen.getByText('1 lesson, 10 min')).toBeTruthy()
  expect(screen.getByText('Free preview')).toBeTruthy()
  await screen.findByText('No reviews yet.')
})

test('logging out reloads the course without the old user’s data', async () => {
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B', role: 'student' },
    }),
  )
  openApp('/courses/7')
  await screen.findByRole('link', { name: 'Start learning' })
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  await screen.findByText('$49.99')
  expect(screen.queryByRole('link', { name: 'Start learning' })).toBeNull()
})

test.each(['/courses/99', '/courses/abc'])('%s shows the missing page', async (path) => {
  openApp(path)
  await screen.findByRole('heading', { name: 'This page doesn’t exist yet' })
})

test('formats prices and durations', () => {
  expect(formatPrice({ is_free: true, price: '0.00' })).toBe('Free')
  expect([20, 600, 3600, 5400, 7170].map(formatDuration)).toEqual([
    '1 min', '10 min', '1 h', '1 h 30 min', '2 h',
  ])
})
