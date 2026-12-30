import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { api } from './api/client'
import { sessionChanged } from './features/auth/authSlice'
import { queryClient, store } from './store/store'
import type { Role } from './types/auth'
import { openApp } from './testApp'

afterEach(cleanup)

// These tests are about routes, so the lists are empty, except for what the home page shows
const categories = [{ id: 3, name: 'Coding', slug: 'coding' }]
let courses: unknown[] = []
api.defaults.adapter = async (config) => ({
  data:
    config.url === '/categories/'
      ? categories
      : { count: 0, results: config.url === '/courses/' ? courses : [] },
  status: 200,
  statusText: '',
  headers: {},
  config,
})

const heading = { student: 'My courses', teacher: 'Your courses' }
const notFound = 'This page doesn’t exist yet'
const welcome = 'Learn something. Teach something.'
const studentWelcome = 'Learn something new today.'
const teacherWelcome = 'Teach something new today.'

test.each<[Role | null, string, string]>([
  [null, '/', welcome],
  [null, '/my-courses', 'Log in'],
  [null, '/teach', 'Log in'],
  ['student', '/', studentWelcome],
  ['teacher', '/', teacherWelcome],
  ['admin', '/', welcome],
  ['student', '/login', studentWelcome],
  ['student', '/my-courses', heading.student],
  ['student', '/teach', heading.student],
  ['teacher', '/teach', heading.teacher],
  ['teacher', '/my-courses', heading.teacher],
  ['admin', '/teach', welcome],
  ['teacher', '/teach/nope', notFound],
])('%s opening %s sees "%s"', async (role, path, expected) => {
  store.dispatch(
    sessionChanged(
      role && {
        tokens: { access: 'a' },
        user: { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B', role },
      },
    ),
  )
  openApp(path)
  expect(await screen.findByRole('heading', { level: 1, name: expected })).toBeTruthy()
})

test('a teacher keeps the same menu while browsing courses', async () => {
  const user = { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B' }
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { ...user, role: 'teacher' },
    }),
  )
  openApp('/teach')
  await screen.findByRole('heading', { level: 1, name: heading.teacher })
  const menu = () =>
    within(screen.getByRole('navigation', { name: 'Main' }))
      .getAllByRole('link')
      .map((link) => link.textContent)
  expect(menu()).toEqual(['Dashboard', 'Messages', 'Browse courses'])

  fireEvent.click(screen.getByRole('link', { name: 'Browse courses' }))
  await screen.findByRole('heading', { level: 1, name: 'Courses' })
  expect(menu()).toEqual(['Dashboard', 'Messages', 'Browse courses'])
})

test('the language list switches to Arabic, right to left, and back', async () => {
  store.dispatch(sessionChanged(null))
  openApp('/')
  fireEvent.change(await screen.findByRole('combobox', { name: 'Language' }), {
    target: { value: 'ar' },
  })

  expect(
    await screen.findByRole('heading', { level: 1, name: 'تعلّم شيئًا. علّم شيئًا.' }),
  ).toBeTruthy()
  expect(document.documentElement.dir).toBe('rtl')
  expect(localStorage.getItem('language')).toBe('ar')

  fireEvent.change(screen.getByRole('combobox', { name: 'اللغة' }), {
    target: { value: 'en' },
  })
  expect(await screen.findByRole('heading', { level: 1, name: welcome })).toBeTruthy()
  expect(document.documentElement.dir).toBe('ltr')
  localStorage.removeItem('language')
})

test('the home page shows the four newest courses, and topics open their category', async () => {
  store.dispatch(sessionChanged(null))
  queryClient.clear()
  courses = [1, 2, 3, 4, 5].map((id) => ({
    id,
    title: `Course ${id}`,
    teacher: { id: 2, first_name: 'Tara', last_name: 'Teacher' },
    thumbnail: null,
    price: '10.00',
    status: 'published',
    average_rating: null,
    reviews_count: 0,
    students_count: 0,
  }))
  openApp('/')
  await screen.findByRole('link', { name: 'Course 4' })
  expect(screen.queryByRole('link', { name: 'Course 5' })).toBeNull()

  fireEvent.click(await screen.findByRole('link', { name: 'Coding' }))
  await screen.findByRole('heading', { level: 1, name: 'Courses' })
  const chosen = await screen.findByRole<HTMLInputElement>('radio', { name: 'Coding' })
  expect(chosen.checked).toBe(true)
})

test('only visitors see the loom', async () => {
  const loom = () => screen.queryByRole('heading', { name: 'Learn and teach, woven together.' })
  store.dispatch(sessionChanged(null))
  openApp('/')
  await screen.findByRole('heading', { level: 1, name: welcome })
  expect(loom()).toBeTruthy()

  const user = { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B' }
  act(() => {
    store.dispatch(
      sessionChanged({ tokens: { access: 'a' }, user: { ...user, role: 'student' } }),
    )
  })
  await screen.findByRole('heading', { level: 1, name: studentWelcome })
  expect(loom()).toBeNull()
})
