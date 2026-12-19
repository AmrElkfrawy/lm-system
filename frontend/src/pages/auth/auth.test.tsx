import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { store } from '../../store/store'
import { openApp } from '../../testApp'
import type { Role } from '../../types/auth'

let replies: Record<string, [status: number, data: unknown]>
let requests: { url: string; body: Record<string, string> }[]

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  const url = config.url!
  requests.push({ url, body: JSON.parse(config.data) })
  const [status, data] = replies[url]
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

// Stands in for Google's script: its button hands over a token right away
let onGoogleToken: (response: { credential: string }) => void
vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client')
window.google = {
  accounts: {
    id: {
      initialize: ({ callback }) => {
        onGoogleToken = callback
      },
      renderButton: (parent) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = 'Continue with Google'
        button.onclick = () => onGoogleToken({ credential: 'google-token' })
        parent.replaceChildren(button)
      },
    },
  },
}

beforeEach(() => {
  replies = {}
  requests = []
  store.dispatch(sessionChanged(null))
})
afterEach(cleanup)

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) =>
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const alertText = async () => (await screen.findByRole('alert')).textContent
const session = (role: Role) => ({
  tokens: { access: 'a' },
  user: { id: 1, email: 'sam@x.co', first_name: 'S', last_name: 'T', role },
})

test('login returns to the page that asked for it, and sends a lowercase email', async () => {
  replies['/auth/login/'] = [200, session('student')]
  openApp('/my-courses')
  await heading('Log in')
  type('Email', ' Sam@X.co ')
  type('Password', 'secret')
  click('Log in')
  await heading('My courses')
  expect(requests[0].body).toEqual({ email: 'sam@x.co', password: 'secret' })
})

test.each([
  [400, { error: ['Invalid email or password.'] }, 'Invalid email or password.'],
  [500, '<html>', 'Something went wrong on the server. Please try again.'],
])('login shows the reason after a %i', async (status, data, message) => {
  replies['/auth/login/'] = [status, data]
  openApp('/login')
  await heading('Log in')
  type('Email', 'sam@x.co')
  type('Password', 'wrong')
  click('Log in')
  expect(await alertText()).toBe(message)
})

const clickGoogle = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }))

test('Google logs in and returns to the page that asked for it', async () => {
  replies['/auth/google/'] = [200, session('student')]
  openApp('/my-courses')
  await heading('Log in')
  await clickGoogle()
  await heading('My courses')
  expect(requests[0]).toEqual({
    url: '/auth/google/',
    body: { credential: 'google-token' },
  })
})

test('Google on the sign-up page sends the chosen role', async () => {
  replies['/auth/google/'] = [200, session('teacher')]
  openApp('/register')
  await heading('Create your account')
  fireEvent.click(screen.getByRole('radio', { name: /Teach/ }))
  await clickGoogle()
  await heading('Teach something new today.')
  expect(requests[0].body).toEqual({ credential: 'google-token', role: 'teacher' })
})

test('Google shows why it could not log in', async () => {
  const message = 'No account uses this Google email yet. Create one first.'
  replies['/auth/google/'] = [400, { error: message }]
  openApp('/login')
  await clickGoogle()
  expect(await alertText()).toBe(message)
  expect(store.getState().auth.session).toBeNull()
})

test('after logging out on a members-only page, the next login starts at home', async () => {
  store.dispatch(sessionChanged(session('teacher')))
  openApp('/teach/profile/password')
  fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))
  await heading('Log in')
  replies['/auth/google/'] = [200, session('teacher')]
  await clickGoogle()
  await heading('Teach something new today.')
})

test('admins are pointed to Django admin and not logged in', async () => {
  replies['/auth/login/'] = [200, session('admin')]
  openApp('/login')
  await heading('Log in')
  type('Email', 'sam@x.co')
  type('Password', 'secret')
  click('Log in')
  expect(await alertText()).toContain('Django admin')
  expect(store.getState().auth.session).toBeNull()
})

test('“Start teaching” on the welcome page opens the form for teachers', async () => {
  openApp('/')
  fireEvent.click(screen.getByRole('link', { name: 'Start teaching' }))
  await heading('Create your account')
  expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Teach/ }).checked).toBe(true)
})

test('register checks the form, then shows API errors under their field', async () => {
  replies['/auth/register/'] = [
    400,
    { email: ['A user with this email already exists.'] },
  ]
  openApp('/register')
  await heading('Create your account')
  fireEvent.click(screen.getByRole('radio', { name: /Teach/ }))
  type('First name', 'Sam')
  type('Last name', 'Teacher')
  type('Email', 'sam@x.co')
  type('Password', 'long-enough')
  type('Confirm password', 'different')
  click('Create account')
  await screen.findByText('Passwords do not match.')
  expect(requests).toHaveLength(0)

  type('Confirm password', 'long-enough')
  click('Create account')
  await screen.findByText('A user with this email already exists.')
  expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  expect(requests[0].body.role).toBe('teacher')

  replies['/auth/register/'] = [201, session('teacher')]
  click('Create account')
  await heading('Teach something new today.')
})

test('password reset goes from email to code to new password to login', async () => {
  replies = {
    '/auth/password/forgot/': [200, {}],
    '/auth/password/verify-code/': [200, { reset_token: 'token' }],
    '/auth/password/reset/': [200, {}],
  }
  openApp('/forgot-password')
  await heading('Reset your password')
  type('Email', 'sam@x.co')
  click('Send code')
  await heading('Check your email')
  type('6-digit code', '012345')
  click('Continue')
  await heading('Choose a new password')
  type('New password', 'long-enough')
  type('Confirm password', 'long-enough')
  click('Save password')
  await heading('Log in')
  expect(requests[1].body).toEqual({ email: 'sam@x.co', code: '012345' })
  expect(requests[2].body.reset_token).toBe('token')
})
