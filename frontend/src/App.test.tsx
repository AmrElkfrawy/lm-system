import { cleanup, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, expect, test } from 'vitest'
import App from './App'
import { sessionChanged } from './features/auth/authSlice'
import { store } from './store/store'
import type { Role } from './types/auth'

beforeAll(() => {
  // jsdom has no matchMedia, which the theme switch reads
  window.matchMedia = () => ({ matches: false }) as MediaQueryList
})

afterEach(cleanup)

const heading = { student: 'My courses', teacher: 'Your courses' }
const notFound = 'This page doesn’t exist yet'
const welcome = 'Learn something. Teach something.'

test.each<[Role | null, string, string]>([
  [null, '/', welcome],
  [null, '/my-courses', 'Log in'],
  [null, '/teach', 'Log in'],
  ['student', '/login', heading.student],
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
        tokens: { access: 'a', refresh: 'r' },
        user: { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B', role },
      },
    ),
  )
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </Provider>,
  )
  expect(await screen.findByRole('heading', { level: 1, name: expected })).toBeTruthy()
})
