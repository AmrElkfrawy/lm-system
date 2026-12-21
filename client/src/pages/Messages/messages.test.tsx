import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { checkAttachment } from '../../features/messaging/files'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'
import type { ChatRequest, Message } from '../../types/messaging'

const sam = { id: 1, first_name: 'Sam', last_name: 'Student' }
const tara = { id: 2, first_name: 'Tara', last_name: 'Teacher' }
const nour = { id: 3, first_name: 'Nour', last_name: 'Student' }
const created_at = '2026-01-05T10:00:00Z'

const message = (id: number, sender: typeof sam, text: string): Message => ({
  id,
  sender,
  text,
  attachment: null,
  attachment_type: null,
  is_edited: false,
  is_deleted: false,
  created_at,
})

let chats: Record<string, { other: typeof sam; unread: number; messages: Message[] }>
let requests: ChatRequest[]
let onlineIds: number[]
let writes: { method?: string; url?: string; body?: unknown }[]
let onWrite: () => [number, unknown]

function read(url = '', page = 1): [number, unknown] {
  if (url === '/conversations/')
    return [
      200,
      {
        results: Object.entries(chats).map(([id, chat]) => ({
          id: Number(id),
          other_participant: chat.other,
          unread_count: chat.unread,
          latest_message: chat.messages.at(-1) ?? null,
        })),
      },
    ]
  if (url === '/chat-requests/pending/') return [200, { results: requests }]
  if (url === '/presence/online/')
    return [
      200,
      { results: onlineIds.map((id) => ({ user: { id }, is_online: true })) },
    ]
  if (url === '/conversations/unread-count/')
    return [200, { unread_conversations: 0 }]
  if (url === '/courses/7/reviews/') return [200, []]
  if (url === '/courses/7/')
    return [
      200,
      {
        id: 7,
        title: 'Intro to Python',
        description: '',
        teacher: tara,
        category: null,
        thumbnail: null,
        price: '0.00',
        is_free: true,
        average_rating: null,
        sections: [],
      },
    ]
  const id = /^\/conversations\/(\d+)\/messages\/$/.exec(url)?.[1]
  if (!id) return [404, {}]
  // Two to a page, newest first
  const newestFirst = [...chats[id].messages].reverse()
  return [
    200,
    {
      next: newestFirst.length > page * 2 ? 'next' : null,
      results: newestFirst.slice((page - 1) * 2, page * 2),
    },
  ]
}

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  let answer: [number, unknown]
  if (config.method === 'get') answer = read(config.url, config.params?.page)
  else {
    const { method, url, data } = config
    const body =
      data instanceof FormData
        ? Object.fromEntries(data)
        : data && JSON.parse(data as string)
    writes.push({ method, url, body })
    answer = onWrite()
  }
  const [status, data] = answer
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

class FakeSocket {
  static all: FakeSocket[] = []
  isClosed = false
  onopen?: () => void
  onmessage?: (event: { data: string }) => void
  onclose?: () => void
  url: string
  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }
  close() {
    this.isClosed = true
    this.onclose?.()
  }
}

const findSocket = (path: string) =>
  waitFor(() => {
    const socket = FakeSocket.all.findLast(
      ({ url, isClosed }) => url.includes(path) && !isClosed,
    )
    if (!socket) throw new Error(`No open socket for ${path}`)
    return socket
  })

// The braces matter: act would wait for a returned promise
const receive = (socket: FakeSocket, event: object) =>
  act(() => {
    socket.onmessage?.({ data: JSON.stringify(event) })
  })

const logIn = (user: typeof sam, role: 'student' | 'teacher') =>
  store.dispatch(
    sessionChanged({
      tokens: { access: 'secret' },
      user: { ...user, email: 'a@b.co', role },
    }),
  )

beforeEach(() => {
  chats = { 4: { other: tara, unread: 0, messages: [message(1, tara, 'Welcome')] } }
  requests = []
  onlineIds = []
  writes = []
  onWrite = () => [200, {}]
  FakeSocket.all = []
  vi.stubGlobal('WebSocket', FakeSocket)
  store.dispatch(sessionChanged(null))
  logIn(sam, 'student')
  queryClient.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }))
const bubbles = () =>
  [...screen.getByRole('log').querySelectorAll('li p')].map((p) => p.textContent)

test('a conversation opens at the newest messages and loads older ones', async () => {
  chats[4].messages = [1, 2, 3].map((id) => message(id, tara, `Message ${id}`))
  openApp('/messages/4')
  await screen.findByRole('log')
  expect(bubbles()).toEqual(['Message 2', 'Message 3'])
  await click('Show older messages')
  await waitFor(() =>
    expect(bubbles()).toEqual(['Message 1', 'Message 2', 'Message 3']),
  )
  expect(screen.queryByRole('button', { name: 'Show older messages' })).toBeNull()
})

test('a live message appears, is marked as read, and updates the menu', async () => {
  openApp('/messages/4')
  await screen.findByRole('log')
  const socket = await findSocket('/ws/chat/')
  expect(socket.url).toMatch(/^ws:\/\/.+\/ws\/chat\/\?token=secret$/)

  // While this tab is in the background, the message stays unread
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  visibility.mockReturnValue('hidden')
  fireEvent(document, new Event('visibilitychange'))
  chats[4].messages.push(message(2, tara, 'Any questions?'))
  chats[4].unread = 1
  receive(socket, { event: 'message.new', conversation_id: 4 })
  await screen.findByRole('link', { name: 'Messages (1)' })
  await waitFor(() => expect(bubbles()).toEqual(['Welcome', 'Any questions?']))
  expect(writes).toHaveLength(0)

  onWrite = () => {
    chats[4].unread = 0
    return [200, {}]
  }
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  await screen.findByRole('link', { name: 'Messages' })
  expect(writes).toEqual([
    { method: 'post', url: '/conversations/4/read/', body: undefined },
  ])
})

test('online status follows the presence socket', async () => {
  openApp('/messages/4')
  await screen.findByRole('log')
  expect(screen.queryByText('Online')).toBeNull()
  const socket = await findSocket('/ws/presence/')
  onlineIds = [tara.id]
  receive(socket, { event: 'presence.update' })
  await screen.findByText('Online')
})

test('a dropped socket reconnects, and logging out closes both', async () => {
  openApp('/messages/4')
  const first = await findSocket('/ws/chat/')
  act(() => first.close())
  const second = await findSocket('/ws/chat/')
  expect(second).not.toBe(first)

  chats[4].messages.push(message(2, tara, 'Sent while offline'))
  act(() => second.onopen?.())
  await waitFor(() => expect(bubbles()).toContain('Sent while offline'))

  act(() => store.dispatch(sessionChanged(null)))
  await waitFor(() =>
    expect(FakeSocket.all.filter(({ isClosed }) => !isClosed)).toEqual([]),
  )
})

test('leaving the page closes the sockets, and coming back reopens them', async () => {
  openApp('/messages/4')
  const first = await findSocket('/ws/presence/')
  fireEvent(window, new Event('pagehide'))
  expect(first.isClosed).toBe(true)
  fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }))
  expect(await findSocket('/ws/presence/')).not.toBe(first)
})

test('messages are sent with Enter or the button, and stay put when that fails', async () => {
  openApp('/messages/4')
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Your message')
  await click('Send')
  await screen.findByText('Write a message or choose a file.')

  fireEvent.change(box, { target: { value: 'Hello' } })
  fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
  expect(writes).toHaveLength(0)
  onWrite = () => [400, { detail: 'Not today.' }]
  fireEvent.keyDown(box, { key: 'Enter' })
  // The box is free for the next message at once, and a failed one comes back
  expect(box.value).toBe('')
  fireEvent.change(box, { target: { value: 'again' } })
  await screen.findByText('Not today.')
  expect(box.value).toBe('Hello\nagain')
  fireEvent.change(box, { target: { value: 'Hello' } })

  onWrite = () => {
    chats[4].messages.push(message(2, sam, 'Hello'))
    return [201, {}]
  }
  await click('Send')
  await waitFor(() => expect(bubbles()).toEqual(['Welcome', 'Hello']))
  await waitFor(() => expect(box.value).toBe(''))
  expect(writes.at(-1)).toEqual({
    method: 'post',
    url: '/conversations/4/messages/',
    body: { text: 'Hello' },
  })
})

test('an attached file is shown by its name until it is sent', async () => {
  openApp('/messages/4')
  const file = new File(['x'], 'sheet.pdf')
  fireEvent.change(await screen.findByLabelText('Attach a file'), {
    target: { files: [file] },
  })
  screen.getByText('sheet.pdf')
  await click('Send')
  await screen.findByText('Attach a file')
  await waitFor(() =>
    expect(writes.map(({ body }) => body)).toEqual([{ text: '', attachment: file }]),
  )
})

test('messages typed quickly are all sent, in order', async () => {
  openApp('/messages/4')
  const box = await screen.findByLabelText('Your message')
  const texts = ['One', 'Two', 'Three']
  for (const text of texts) {
    fireEvent.change(box, { target: { value: text } })
    fireEvent.keyDown(box, { key: 'Enter' })
  }
  await waitFor(() =>
    expect(writes.map(({ body }) => body)).toEqual(texts.map((text) => ({ text }))),
  )
})

test('only your own messages can be deleted', async () => {
  chats[4].messages.push(message(2, sam, 'Oops'))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  openApp('/messages/4')
  await screen.findByRole('log')
  expect(screen.getAllByRole('button', { name: /^Delete message/ })).toHaveLength(1)
  onWrite = () => {
    chats[4].messages[1] = { ...message(2, sam, ''), is_deleted: true }
    return [204, '']
  }
  await click('Delete message: Oops')
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /^Delete message/ })).toBeNull(),
  )
  expect(writes).toEqual([{ method: 'delete', url: '/messages/2/', body: undefined }])
})

test('a teacher accepts a request and lands in the new conversation', async () => {
  logIn(tara, 'teacher')
  chats = {}
  requests = [
    { id: 8, sender: sam, created_at },
    { id: 9, sender: nour, created_at },
  ]
  openApp('/teach')
  fireEvent.click(await screen.findByRole('link', { name: 'Messages (2)' }))
  onWrite = () => {
    requests = requests.slice(0, 1)
    return [200, {}]
  }
  await click('Decline Nour Student')
  await screen.findByRole('link', { name: 'Messages (1)' })
  // Open for notifications, though there is nobody to chat with yet
  const first = await findSocket('/ws/chat/')

  onWrite = () => {
    requests = []
    chats = { 5: { other: sam, unread: 0, messages: [] } }
    return [200, { conversation_id: 5 }]
  }
  await click('Accept Sam Student')
  await screen.findByRole('heading', { name: 'Sam Student' })
  await screen.findByText('Say hello to Sam.')
  expect(writes.map(({ url }) => url)).toEqual([
    '/chat-requests/9/reject/',
    '/chat-requests/8/accept/',
  ])
  // A new one, which hears from the new conversation
  await waitFor(() => expect(first.isClosed).toBe(true))
  await findSocket('/ws/chat/')
})

test('the course page asks for a chat, or opens the one you have', async () => {
  chats = {}
  openApp('/courses/7')
  onWrite = () => [409, { detail: 'A pending chat request already exists.' }]
  await click('Ask to message Tara')
  await waitFor(() => expect(writes).toHaveLength(1))
  onWrite = () => [201, {}]
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Ask to message Tara' })
        .disabled,
    ).toBe(false),
  )
  await click('Ask to message Tara')
  await screen.findByRole('button', { name: 'Request sent' })
  expect(writes[1].body).toEqual({ receiver_id: 2 })
  cleanup()
  queryClient.clear()

  chats = { 4: { other: tara, unread: 0, messages: [] } }
  openApp('/courses/7')
  const link = await screen.findByRole('link', { name: 'Message Tara' })
  expect(link.getAttribute('href')).toBe('/messages/4')
})

test('someone else’s conversation is not found', async () => {
  openApp('/messages/99')
  await screen.findByText('We couldn’t find this conversation')
})

test('checks attachments before uploading', () => {
  const MB = 1024 * 1024
  expect(checkAttachment({ name: 'a.PNG', size: 5 * MB })).toBeUndefined()
  expect(checkAttachment({ name: 'a.png', size: 5 * MB + 1 })).toContain('5 MB')
  expect(checkAttachment({ name: 'a.docx', size: 10 * MB })).toBeUndefined()
  expect(checkAttachment({ name: 'a.pdf', size: 10 * MB + 1 })).toContain('10 MB')
  expect(checkAttachment({ name: 'a.exe', size: 1 })).toContain('Choose an image')
})
