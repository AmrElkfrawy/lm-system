import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'
import type { User } from '../../types/auth'
import type { Notification } from '../../types/notification'

const sam = { id: 3, first_name: 'Sam', last_name: 'Student' }

const notification = (
  id: number,
  kind: Notification['kind'],
  lesson_title: string | null = null,
): Notification => ({
  id,
  kind,
  actor: sam,
  course: 7,
  course_title: 'Intro to Python',
  lesson: lesson_title ? 10 : null,
  lesson_title,
  is_read: false,
  created_at: '2026-12-01T10:00:00Z',
})

let notifications: Notification[]
let status: number
let calls: string[]

api.defaults.adapter = async (config) => {
  const read = config.url?.match(/^\/notifications\/(\d+)\/read\/$/)
  if (config.url?.startsWith('/notifications/')) calls.push(config.url)
  if (read)
    notifications = notifications.map((item) =>
      item.id <= Number(read[1]) ? { ...item, is_read: true } : item,
    )
  const results = config.url === '/notifications/' ? notifications : []
  const response = { data: { results }, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

const logIn = (role: User['role']) =>
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { id: 2, first_name: 'Tara', last_name: 'T', email: 't@b.co', role },
    }),
  )

beforeEach(() => {
  notifications = []
  status = 200
  calls = []
  logIn('teacher')
  queryClient.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const bell = (name: string) => screen.findByRole('link', { name })
const reads = () => calls.filter((url) => url.endsWith('/read/'))

test('the bell counts the unread ones until the list is opened', async () => {
  notifications = [
    notification(9, 'review'),
    notification(8, 'enrollment'),
    { ...notification(4, 'enrollment'), is_read: true },
  ]
  openApp('/teach')
  fireEvent.click(await bell('Notifications (2)'))
  await screen.findByRole('heading', { level: 1, name: 'Notifications' })
  await bell('Notifications')
  expect(reads()).toEqual(['/notifications/9/read/'])

  // One that arrives while the list is open has been seen too
  notifications = [notification(12, 'comment', 'Welcome'), ...notifications]
  await queryClient.invalidateQueries({ queryKey: ['notifications'] })
  await screen.findByText('Welcome')
  await waitFor(() => expect(reads()).toHaveLength(2))
  expect(reads()[1]).toBe('/notifications/12/read/')
})

test('a new one shows at once, also for someone without conversations', async () => {
  const sockets: FakeSocket[] = []
  class FakeSocket {
    url: string
    onmessage?: (event: { data: string }) => void
    constructor(url: string) {
      this.url = url
      sockets.push(this)
    }
    close() {}
  }
  vi.stubGlobal('WebSocket', FakeSocket)
  openApp('/teach')
  await bell('Notifications')
  const chat = await waitFor(() => {
    const socket = sockets.find(({ url }) => url.includes('/ws/chat/'))
    if (!socket) throw new Error('No chat socket')
    return socket
  })

  notifications = [notification(5, 'enrollment')]
  act(() => {
    chat.onmessage?.({ data: JSON.stringify({ event: 'notification.new' }) })
  })
  await bell('Notifications (1)')
})

test('a long list is counted as 9+', async () => {
  notifications = Array.from({ length: 10 }, (_, id) => notification(id, 'review'))
  openApp('/teach')
  await bell('Notifications (9+)')
})

test.each([
  ['enrollment', null, 'enrolled in Intro to Python', '/courses/7'],
  ['review', null, 'reviewed Intro to Python', '/courses/7'],
  ['review_reply', null, 'replied to your review of Intro to Python', '/courses/7'],
  ['comment', null, 'commented on Intro to Python', '/courses/7'],
  ['comment', 'Welcome', 'commented on Welcome', '/courses/7/lessons/10'],
  [
    'comment_reply',
    'Welcome',
    'replied to your comment on Welcome',
    '/courses/7/lessons/10',
  ],
] as const)('%s (lesson: %s) says what happened', async (kind, lesson, text, href) => {
  logIn('student')
  notifications = [notification(1, kind, lesson)]
  openApp('/notifications')
  const link = await screen.findByRole('link', { name: new RegExp(`^Sam Student ${text}`) })
  expect(link.getAttribute('href')).toBe(href)
})

test('a failed load can be tried again, and an empty list says what to expect', async () => {
  status = 400
  openApp('/teach/notifications')
  await screen.findByText('We couldn’t load your notifications')
  status = 200
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByText(/^Enrollments, reviews and comments on your courses/)
  cleanup()

  logIn('student')
  openApp('/notifications')
  await screen.findByText(/^Replies to your reviews and comments/)
  expect(reads()).toEqual([])
})

test('only students and teachers have a bell', async () => {
  for (const log of [() => logIn('admin'), () => store.dispatch(sessionChanged(null))]) {
    log()
    openApp('/courses')
    await screen.findByRole('main')
    expect(screen.queryByRole('link', { name: /^Notifications/ })).toBeNull()
    cleanup()
  }
  expect(calls).toEqual([])
})
