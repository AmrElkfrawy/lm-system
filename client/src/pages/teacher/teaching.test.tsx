import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, CanceledError, type InternalAxiosRequestConfig } from 'axios'
import toast from 'react-hot-toast'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { lessonFile } from '../../features/teaching/files'
import { moveItem, nextOrder } from '../../features/teaching/order'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'

const lesson = {
  id: 5,
  title: 'Variables',
  caption: '',
  content_type: 'video',
  duration_seconds: 600,
  order: 4,
  is_free: false,
}
const course = {
  id: 7,
  title: 'Intro to Python',
  description: '',
  teacher: { id: 1, first_name: 'Tara', last_name: 'Teacher' },
  category: null,
  thumbnail: null,
  price: '0.00',
  is_free: true,
  status: 'draft',
  average_rating: null,
  reviews_count: 0,
  students_count: 2,
  is_enrolled: false,
  sections: [{ id: 3, title: 'Basics', order: 1, lessons: [lesson] }],
}

// Only the latest month had any students
const months = Array.from({ length: 12 }, (_, index) => ({
  month: `2026-${String(index + 1).padStart(2, '0')}-01`,
  students: index === 11 ? 3 : 0,
  earnings: index === 11 ? 59.97 : 0,
}))

let current: typeof course
let writes: { method: string; url: string; body: Record<string, unknown> }[]
let onWrite: (config: InternalAxiosRequestConfig) => Promise<[number, unknown]>

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  const reply = (status: number, data: unknown) => {
    const response = { data, status, statusText: '', headers: {}, config }
    if (status < 400) return response
    throw new AxiosError('failed', undefined, config, {}, response)
  }
  if (config.method === 'get') {
    if (config.url === '/categories/') return reply(200, [{ id: 2, name: 'Programming' }])
    if (config.url === '/me/teaching/') return reply(200, { results: [current] })
    if (config.url === '/me/teaching/stats/')
      return reply(200, { students: 42, earnings: 1234.5, months })
    return config.url === '/courses/7/' ? reply(200, current) : reply(404, {})
  }
  const body =
    config.data instanceof FormData
      ? Object.fromEntries(config.data)
      : JSON.parse(config.data ?? '{}')
  writes.push({ method: config.method!, url: config.url!, body })
  return reply(...(await onWrite(config)))
}

const logIn = (id: number) =>
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { id, email: 'a@b.co', first_name: 'A', last_name: 'B', role: 'teacher' },
    }),
  )

beforeEach(() => {
  current = course
  writes = []
  onWrite = async () => [200, { id: 7 }]
  logIn(1)
  queryClient.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const button = (name: string) => screen.findByRole('button', { name })
const click = async (name: string) => fireEvent.click(await button(name))
const type = async (label: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } })
const choose = async (file: File) =>
  fireEvent.change(await screen.findByLabelText('Video or PDF'), {
    target: { files: [file] },
  })
const pdf = new File(['%PDF'], 'Guide.PDF', { type: 'application/pdf' })

test('creates a draft and opens its editor', async () => {
  openApp('/teach')
  fireEvent.click(await screen.findByRole('link', { name: 'New course' }))
  await type('Title', 'Intro to Python')
  await type('Price (USD)', '10.999')
  await click('Create draft')
  await screen.findByText('Enter a price such as 0, 20 or 49.99.')
  expect(writes).toHaveLength(0)

  await type('Price (USD)', '10.99')
  await type('Category', '2')
  await click('Create draft')
  await screen.findByRole('heading', { level: 1, name: 'Intro to Python' })
  expect(writes[0]).toMatchObject({ method: 'post', url: '/courses/' })
  expect(writes[0].body).toEqual({
    title: 'Intro to Python',
    description: '',
    category: '2',
    price: '10.99',
  })
})

test('the dashboard shows students and earnings by month', async () => {
  openApp('/teach')
  await screen.findByText('2 students')
  await screen.findByText('42')
  screen.getByText('$1,234.50')
  screen.getByText('+3 this month')
  screen.getByText('+$59.97 this month')
  fireEvent.click(screen.getByText('Month by month'))
  const [, newest, ...older] = screen.getAllByRole('row')
  expect(newest.textContent).toBe('Dec 20263$59.97')
  expect(older.at(-1)?.textContent).toBe('Jan 20260$0.00')
})

test('uploads a PDF lesson after the last one', async () => {
  openApp('/teach/courses/7')
  await click('Add lesson to Basics')
  await type('Lesson title', 'Guide')
  await click('Add lesson')
  await screen.findByText('Choose a video or PDF file.')
  await choose(pdf)
  await click('Add lesson')
  await button('Add lesson to Basics')
  expect(writes).toHaveLength(1)
  expect(writes[0].url).toBe('/sections/3/lessons/')
  expect(writes[0].body).toMatchObject({
    title: 'Guide',
    content_type: 'pdf',
    order: '5',
    is_free: 'false',
  })
  expect((writes[0].body.pdf as File).name).toBe('Guide.PDF')
})

test('editing a lesson keeps its file and position unless they change', async () => {
  openApp('/teach/courses/7')
  await click('Edit Variables')
  fireEvent.click(await screen.findByRole('checkbox'))
  await click('Save lesson')
  await button('Edit Variables')
  expect(writes[0]).toEqual({
    method: 'patch',
    url: '/lessons/5/',
    body: { title: 'Variables', caption: '', is_free: 'true' },
  })
})

test('moves sections and lessons, and keeps the keyboard focus', async () => {
  const lessons = ['A', 'B', 'C'].map((title, index) => ({
    ...lesson,
    id: index + 1,
    title,
    order: index + 1,
  }))
  current = {
    ...course,
    sections: [
      { id: 3, title: 'Basics', order: 1, lessons },
      { id: 4, title: 'Advanced', order: 2, lessons: [lesson] },
    ],
  }
  // Saves the number like the API, and returns the lists sorted by it
  onWrite = async (config) => {
    const [, kind, id] = config.url!.split('/')
    const { order } = JSON.parse(config.data)
    const save = <T extends { id: number; order: number }>(items: T[]) =>
      items
        .map((item) => (item.id === Number(id) ? { ...item, order } : item))
        .sort((a, b) => a.order - b.order)
    const { sections } = current
    current = {
      ...current,
      sections:
        kind === 'sections'
          ? save(sections)
          : sections.map((section) => ({ ...section, lessons: save(section.lessons) })),
    }
    return [200, {}]
  }
  openApp('/teach/courses/7')
  const isDisabled = async (name: string) =>
    ((await button(name)) as HTMLButtonElement).disabled
  const orderBecomes = (kind: 'Edit' | 'Rename', titles: string) =>
    waitFor(() =>
      expect(
        screen
          .getAllByRole('button', { name: new RegExp(`^${kind} `) })
          .map((found) => found.ariaLabel!.slice(kind.length + 1))
          .join(),
      ).toBe(titles),
    )
  const focusReaches = (name: string) =>
    waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name })),
    )
  // Browsers focus a button when it is pressed
  const press = async (name: string) => {
    ;(await button(name)).focus()
    await click(name)
  }
  expect(await isDisabled('Move A up')).toBe(true)
  expect(await isDisabled('Move C down')).toBe(true)
  // A lesson on its own has nowhere to go
  expect(screen.queryByRole('button', { name: 'Move Variables up' })).toBeNull()

  await press('Move A down')
  await orderBecomes('Edit', 'B,A,C,Variables')
  await focusReaches('Move A down')
  expect(writes.map(({ url, body }) => [url, body])).toEqual([
    ['/lessons/2/', { order: 1 }],
    ['/lessons/1/', { order: 2 }],
  ])

  // It is last now, so only the other button can take the focus
  await press('Move A down')
  await orderBecomes('Edit', 'B,C,A,Variables')
  await focusReaches('Move A up')

  writes = []
  await press('Move Advanced up')
  await orderBecomes('Rename', 'Advanced,Basics')
  await focusReaches('Move Advanced down')
  expect(writes.map(({ url }) => url)).toEqual(['/sections/4/', '/sections/3/'])
})

test('a move that fails says why', async () => {
  const second = { ...lesson, id: 6, title: 'Loops', order: 5 }
  current = { ...course, sections: [{ ...course.sections[0], lessons: [lesson, second] }] }
  const showError = vi.spyOn(toast, 'error')
  onWrite = async () => [400, { video: ['A video file is required.'] }]
  openApp('/teach/courses/7')
  await click('Move Loops up')
  await waitFor(() =>
    expect(showError).toHaveBeenCalledWith('A video file is required.'),
  )
  expect(writes).toHaveLength(1)
})

test('cancel stops an upload, and an API error keeps the form open', async () => {
  let aborted = false
  onWrite = (config) =>
    new Promise((_, reject) => {
      config.signal!.addEventListener!('abort', () => {
        aborted = true
        reject(new CanceledError())
      })
    })
  openApp('/teach/courses/7')
  await click('Edit Variables')
  await choose(pdf)
  await click('Save lesson')
  await waitFor(() => expect(writes).toHaveLength(1))
  await click('Cancel')
  await button('Edit Variables')
  expect(aborted).toBe(true)

  onWrite = async () => [400, { pdf: ['PDF file too large (max 25 MB).'] }]
  await click('Edit Variables')
  await choose(pdf)
  await click('Save lesson')
  expect((await screen.findByRole('alert')).textContent).toContain('too large')
})

test('publishing needs a lesson', async () => {
  current = { ...course, sections: [] }
  openApp('/teach/courses/7')
  expect(((await button('Publish')) as HTMLButtonElement).disabled).toBe(true)
  cleanup()
  queryClient.clear()

  current = course
  onWrite = async () => {
    current = { ...course, status: 'published' }
    return [200, {}]
  }
  openApp('/teach/courses/7')
  await click('Publish')
  await button('Unpublish')
  expect(writes[0].body).toEqual({ status: 'published' })

  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await click('Unpublish')
  expect(confirm).toHaveBeenCalledOnce()
  expect(writes).toHaveLength(1)
})

test('deleting asks first', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  openApp('/teach/courses/7')
  await click('Delete Basics')
  expect(confirm.mock.calls[0][0]).toContain('its 1 lesson')
  expect(writes).toHaveLength(0)

  confirm.mockReturnValue(true)
  await click('Delete course')
  await screen.findByRole('heading', { level: 1, name: 'Your courses' })
  expect(writes).toEqual([{ method: 'delete', url: '/courses/7/', body: {} }])
})

test('a teacher cannot open the editor of someone else’s course', async () => {
  logIn(2)
  openApp('/teach/courses/7')
  await within(await screen.findByRole('main')).findByText('This page doesn’t exist yet')
})

test('checks file types and sizes before uploading', () => {
  const check = (name: string, megabytes: number) => {
    const file = new File([], name)
    Object.defineProperty(file, 'size', { value: megabytes * 1024 * 1024 })
    return lessonFile.safeParse([file]).success
  }
  expect(check('a.mp4', 500)).toBe(true)
  expect(check('a.mp4', 501)).toBe(false)
  expect(check('a.pdf', 26)).toBe(false)
  expect(check('a.exe', 1)).toBe(false)
  expect(lessonFile.safeParse(undefined).success).toBe(true)
})

test('new items go last', () => {
  expect(nextOrder([])).toBe(1)
  expect(nextOrder([{ order: 9 }, { order: 2 }])).toBe(10)
})

test('a move gives every item its own number, and saves only what changed', () => {
  const items = (...orders: number[]) => orders.map((order, id) => ({ id, order }))
  expect(moveItem(items(1, 2, 3), 2, -1)).toEqual([
    { id: 2, order: 2 },
    { id: 1, order: 3 },
  ])
  expect(moveItem(items(0, 1, 1), 0, 1)).toEqual([
    { id: 0, order: 2 },
    { id: 2, order: 3 },
  ])
})
