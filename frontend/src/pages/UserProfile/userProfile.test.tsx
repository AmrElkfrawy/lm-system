import { cleanup, fireEvent, screen } from '@testing-library/react'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'

const tara = { id: 2, first_name: 'Tara', last_name: 'Teacher' }
const sam = { id: 3, first_name: 'Sam', last_name: 'Student' }
const course = {
  id: 7,
  title: 'Intro to Python',
  description: '',
  teacher: tara,
  category: null,
  thumbnail: null,
  price: '0.00',
  is_free: true,
  status: 'published',
  average_rating: 5,
  reviews_count: 1,
  students_count: 1,
  sections: [],
  is_enrolled: false,
}
const review = { id: 1, student: { ...sam, avatar: '/a.png' }, rating: 5, comment: 'Nice', replies: [], created_at: '2026-12-01' }

api.defaults.adapter = async (config) => {
  const isLoggedIn = Boolean(config.headers.get('Authorization'))
  const answers: Record<string, [number, unknown]> = {
    '/courses/7/': [200, course],
    '/courses/7/reviews/': [200, [review]],
    '/users/2/': [
      200,
      { ...tara, role: 'teacher', avatar: '/a.png', bio: 'I teach.', courses: [course] },
    ],
    '/users/3/': isLoggedIn
      ? [200, { ...sam, role: 'student', avatar: '/a.png', bio: '', courses: [] }]
      : [401, {}],
    '/users/4/': [404, {}],
  }
  const [status, data] = answers[config.url!] ?? [200, { results: [] }]
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

beforeEach(() => {
  store.dispatch(sessionChanged(null))
  queryClient.clear()
})
afterEach(cleanup)

const open = async (name: string) =>
  fireEvent.click(await screen.findByRole('link', { name }))

test('a teacher’s name on a course opens their profile and courses', async () => {
  openApp('/courses/7')
  await open('Tara Teacher')
  await screen.findByRole('heading', { level: 1, name: 'Tara Teacher' })
  expect(screen.getByText('I teach.')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Courses' })).toBeTruthy()
  await open('Intro to Python')
  await screen.findByRole('heading', { level: 1, name: 'Intro to Python' })
})

test('a reviewer’s profile asks visitors to log in', async () => {
  openApp('/courses/7')
  await open('Sam Student')
  await screen.findByText('Log in to see this profile')
  cleanup()

  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { ...tara, email: 't@b.co', role: 'teacher' },
    }),
  )
  openApp('/users/3')
  await screen.findByRole('heading', { level: 1, name: 'Sam Student' })
  expect(screen.getByRole('heading', { name: 'Enrolled courses' })).toBeTruthy()
  expect(screen.getByText('Not enrolled in a course yet.')).toBeTruthy()
  // Nothing written, so no empty section
  expect(screen.queryByRole('heading', { name: 'About' })).toBeNull()
})

test('a person who left has no profile', async () => {
  openApp('/users/4')
  await screen.findByText('This profile isn’t available')
})
