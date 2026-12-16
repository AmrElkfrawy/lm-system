import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { api } from '../../api/client'
import App from '../../App'
import { sessionChanged } from '../../features/auth/authSlice'
import { formatDuration, formatPrice } from '../../features/courses/format'
import { queryClient, store } from '../../store/store'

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
    if (url === '/categories/') return [200, [{ id: 3, name: 'Programming' }]]
    if (url === '/courses/') return [200, { count: 30, results: [course] }]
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

const open = (path: string) =>
  render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  )

test('filters are sent to the API, and changing one goes back to page 1', async () => {
  open('/courses?page=2&search=python&utm=ad')
  await screen.findByText('Page 2 of 3')
  expect(listParams.at(-1)).toEqual({ search: 'python', page: '2', page_size: '12' })
  expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('python')

  await screen.findByRole('option', { name: 'Programming' })
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: '3' } })
  await screen.findByText('Page 1 of 3')
  expect(listParams.at(-1)).toEqual({ search: 'python', category: '3', page_size: '12' })

  fireEvent.click(screen.getByRole('link', { name: 'Next' }))
  await screen.findByText('Page 2 of 3')
  expect(listParams.at(-1)).toMatchObject({ category: '3', page: '2' })
})

test('an empty result offers to clear the filters', async () => {
  respond = ({ url }) => [200, url === '/courses/' ? { count: 0, results: [] } : []]
  open('/courses?search=nothing')
  await screen.findByText('No courses found')
  expect(screen.getByRole('link', { name: 'Clear filters' })).toBeTruthy()
})

test('a failed list can be tried again', async () => {
  const working = respond
  respond = () => [400, { detail: 'Bad filter.' }]
  open('/courses')
  await screen.findByText('We couldn’t load the courses')
  respond = working
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('link', { name: 'Intro to Python' })
})

test('the course page shows the outline and price', async () => {
  open('/courses/7')
  await screen.findByRole('heading', { level: 1, name: 'Intro to Python' })
  expect(screen.getByText('$49.99')).toBeTruthy()
  expect(screen.getByText('1 lesson, 10 min')).toBeTruthy()
  expect(screen.getByText('Free preview')).toBeTruthy()
  await screen.findByText('No reviews yet.')
})

test('logging out reloads the course without the old user’s data', async () => {
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a', refresh: 'r' },
      user: { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B', role: 'student' },
    }),
  )
  open('/courses/7')
  await screen.findByText('You’re enrolled')
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  await screen.findByText('$49.99')
  expect(screen.queryByText('You’re enrolled')).toBeNull()
})

test.each(['/courses/99', '/courses/abc'])('%s shows the missing page', async (path) => {
  open(path)
  await screen.findByRole('heading', { name: 'This page doesn’t exist yet' })
})

test('formats prices and durations', () => {
  expect(formatPrice({ is_free: true, price: '0.00' })).toBe('Free')
  expect([20, 600, 3600, 5400, 7170].map(formatDuration)).toEqual([
    '1 min', '10 min', '1 h', '1 h 30 min', '2 h',
  ])
})
