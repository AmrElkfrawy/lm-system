import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'
import type { Comment, Review } from '../../types/course'

const teacher = { id: 2, first_name: 'Tara', last_name: 'Teacher' }
const sam = { id: 1, first_name: 'Sam', last_name: 'Student' }
const nour = { id: 3, first_name: 'Nour', last_name: 'Student' }
const created_at = '2026-01-05T10:00:00Z'

const lessons = [
  { id: 10, title: 'Welcome', content_type: 'video', is_free: true },
  { id: 11, title: 'Guide', content_type: 'pdf', is_free: false },
].map((lesson) => ({ ...lesson, caption: '', duration_seconds: null, order: 1 }))

let isEnrolled: boolean
let isFree: boolean
let isPublished: boolean
let done: number[]
let reviews: Review[]
let comments: Comment[]
let writes: unknown[][]
let onWrite: () => [number, unknown] | void

const getCourse = () => ({
  id: 7,
  title: 'Intro to Python',
  description: '',
  teacher,
  category: null,
  thumbnail: null,
  price: isFree ? '0.00' : '20.00',
  is_free: isFree,
  status: isPublished ? 'published' : 'draft',
  average_rating: null,
  reviews_count: 0,
  students_count: 1,
  is_enrolled: isEnrolled,
  total_lessons: 2,
  completed_lessons: done.length,
  next_lesson_id: lessons.find(({ id }) => !done.includes(id))?.id ?? null,
  sections: [
    {
      id: 1,
      title: 'Start here',
      order: 1,
      lessons: lessons.map((lesson) => {
        const is_locked = !isEnrolled && !lesson.is_free
        const content_url = is_locked ? null : `http://media.test/${lesson.id}`
        return { ...lesson, is_locked, content_url }
      }),
    },
  ],
})

function read(url = ''): [number, unknown] {
  if (url === '/courses/7/') return [200, getCourse()]
  if (url === '/courses/7/reviews/') return [200, reviews]
  if (url === '/me/courses/')
    return [200, { results: isEnrolled ? [getCourse()] : [] }]
  if (url === '/courses/7/progress/' && isEnrolled)
    return [
      200,
      {
        total_lessons: 2,
        completed_lessons: done.length,
        completed_lesson_ids: done,
      },
    ]
  if (/^\/lessons\/\d+\/comments\/$/.test(url)) return [200, comments]
  return [404, { detail: 'Not found.' }]
}

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  let answer: [number, unknown]
  if (config.method === 'get') answer = read(config.url)
  else {
    const body = config.data ? [JSON.parse(config.data)] : []
    writes.push([config.method, config.url, ...body])
    answer = onWrite() ?? [200, {}]
  }
  const [status, data] = answer
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

const logIn = (person: typeof sam, role: 'student' | 'teacher' = 'student') =>
  store.dispatch(
    sessionChanged({
      tokens: { access: 'a' },
      user: { ...person, email: 'a@b.co', role },
    }),
  )

beforeEach(() => {
  isEnrolled = true
  isFree = false
  isPublished = true
  done = []
  reviews = []
  comments = []
  writes = []
  onWrite = () => {}
  logIn(sam)
  queryClient.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }))
const type = async (label: string, value: string) =>
  fireEvent.change(await screen.findByRole('textbox', { name: label }), {
    target: { value },
  })
const href = async (name: string) =>
  (await screen.findByRole('link', { name })).getAttribute('href')

test('enrolling in a paid course opens the payment page', async () => {
  isEnrolled = false
  const assign = vi.fn()
  vi.stubGlobal('location', { ...window.location, assign })
  openApp('/courses/7')
  await screen.findByText('$20.00')
  screen.getByText(/pay by card on Stripe’s secure page/)

  const checkout_url = 'https://checkout.stripe.com/c/pay/1'
  onWrite = () => [201, { checkout_url }]
  await click('Enroll')
  await waitFor(() => expect(assign).toHaveBeenCalledWith(checkout_url))
  // Nothing is paid yet
  await screen.findByRole('button', { name: 'Enroll' })
  expect(screen.queryByRole('link', { name: 'Start learning' })).toBeNull()
  expect(writes).toEqual([['post', '/courses/7/purchase/']])
})

test('after paying, the course opens once the payment is confirmed', async () => {
  isEnrolled = false
  openApp('/courses/7?paid=1')
  await screen.findByText('Confirming your payment…')
  expect(screen.queryByRole('button', { name: 'Enroll' })).toBeNull()

  isEnrolled = true
  await screen.findByRole('link', { name: 'Start learning' }, { timeout: 4000 })
  expect(screen.queryByText('Confirming your payment…')).toBeNull()
})

test('enrolling in a free course opens the lessons', async () => {
  isEnrolled = false
  isFree = true
  openApp('/courses/7')
  await screen.findByText('Free')
  expect(screen.queryByText(/pay by card/)).toBeNull()
  // Only the preview can be opened
  screen.getByRole('link', { name: 'Welcome' })
  expect(screen.queryByRole('link', { name: 'Guide' })).toBeNull()

  onWrite = () => {
    isEnrolled = true
  }
  await click('Enroll')
  expect(await href('Start learning')).toBe('/courses/7/lessons/10')
  expect(await href('Guide')).toBe('/courses/7/lessons/11')
  expect(writes).toEqual([['post', '/courses/7/enroll/']])
})

test('visitors log in first and come back to the course', async () => {
  isEnrolled = false
  store.dispatch(sessionChanged(null))
  openApp('/courses/7')
  fireEvent.click(await screen.findByRole('link', { name: 'Log in to enroll' }))
  await screen.findByRole('heading', { level: 1, name: 'Log in' })
  logIn(sam)
  await screen.findByRole('heading', { level: 1, name: 'Intro to Python' })
})

test('marking a lesson updates the progress and the next step', async () => {
  openApp('/courses/7/lessons/10')
  await screen.findByText('0 of 2 completed')
  onWrite = () => {
    done = [10]
  }
  await click('Mark as completed')
  await screen.findByText('1 of 2 completed')
  screen.getByRole('button', { name: 'Mark as not completed' })
  screen.getByLabelText('Completed')

  fireEvent.click(screen.getByRole('link', { name: 'Next lesson' }))
  await screen.findByRole('heading', { level: 1, name: 'Guide' })
  expect(await href('Open PDF in a new tab')).toBe('http://media.test/11')
  expect(screen.queryByRole('link', { name: 'Next lesson' })).toBeNull()

  fireEvent.click(screen.getByRole('link', { name: 'Intro to Python' }))
  expect(await href('Continue learning')).toBe('/courses/7/lessons/11')
  expect(writes).toEqual([['post', '/lessons/10/complete/']])
})

test('watching a video to the end completes it once', async () => {
  openApp('/courses/7/lessons/10')
  await screen.findByText('0 of 2 completed')
  onWrite = () => {
    done = [10]
  }
  fireEvent.ended(screen.getByLabelText('Welcome'))
  await screen.findByText('1 of 2 completed')
  fireEvent.ended(screen.getByLabelText('Welcome'))
  expect(writes).toHaveLength(1)
})

test('a video the browser can’t play can still be opened', async () => {
  openApp('/courses/7/lessons/10')
  fireEvent.error(await screen.findByLabelText('Welcome'))
  expect(await href('Open the video file')).toBe('http://media.test/10')
})

test('visitors can watch a preview, but not a locked lesson', async () => {
  isEnrolled = false
  store.dispatch(sessionChanged(null))
  openApp('/courses/7/lessons/10')
  fireEvent.ended(await screen.findByLabelText('Welcome'))
  await screen.findByText('Enroll in the course to join in.')
  expect(screen.queryByRole('button', { name: 'Mark as completed' })).toBeNull()
  expect(writes).toHaveLength(0)

  fireEvent.click(screen.getByRole('link', { name: 'Next lesson' }))
  await screen.findByText('This lesson is locked')
})

test('an unknown lesson shows the missing page', async () => {
  openApp('/courses/7/lessons/99')
  await screen.findByRole('heading', { name: 'This page doesn’t exist yet' })
})

const review = (person: typeof sam): Review => ({
  id: 5,
  student: { ...person, avatar: '/a.png' },
  rating: 4,
  comment: 'Clear.',
  replies: [],
  created_at,
})

test('a review needs a rating, and each student writes one', async () => {
  openApp('/courses/7')
  await type('Your review (optional)', 'Clear.')
  await click('Post review')
  await screen.findByText('Choose a rating.')
  expect(writes).toHaveLength(0)

  onWrite = () => {
    reviews = [review(sam)]
  }
  fireEvent.click(screen.getByRole('radio', { name: '4 stars' }))
  await click('Post review')
  await screen.findByRole('img', { name: '4 out of 5' })
  expect(screen.queryByRole('button', { name: 'Post review' })).toBeNull()

  await click('Edit your review')
  const four = screen.getByRole<HTMLInputElement>('radio', { name: '4 stars' })
  expect(four.checked).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: '5 stars' }))
  await click('Save review')
  await screen.findByRole('button', { name: 'Edit your review' })

  vi.spyOn(window, 'confirm').mockReturnValue(true)
  onWrite = () => {
    reviews = []
  }
  await click('Delete your review')
  await screen.findByText('No reviews yet.')
  expect(writes).toEqual([
    ['post', '/courses/7/reviews/', { rating: '4', comment: 'Clear.' }],
    ['patch', '/reviews/5/', { rating: '5', comment: 'Clear.' }],
    ['delete', '/reviews/5/'],
  ])
})

test('students can answer a review and take their reply back', async () => {
  reviews = [review(nour)]
  openApp('/courses/7')
  await click('Reply to Nour Student')
  await type('Reply to Nour Student', ' Agreed ')
  onWrite = () => {
    const replies = [
      { id: 8, author: sam, body: 'Agreed', created_at },
      { id: 9, author: teacher, body: 'Thank you', created_at },
    ]
    reviews = [{ ...review(nour), replies }]
  }
  await click('Post reply')
  await screen.findByText('Agreed')
  expect(screen.queryByRole('button', { name: 'Post reply' })).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'Delete reply by Tara Teacher' }),
  ).toBeNull()

  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await click('Delete reply by Sam Student')
  expect(confirm).toHaveBeenCalledWith('Delete this reply?')
  confirm.mockReturnValue(true)
  await click('Delete reply by Sam Student')
  await waitFor(() => expect(writes).toHaveLength(2))
  expect(writes).toEqual([
    ['post', '/reviews/5/replies/', { body: 'Agreed' }],
    ['delete', '/review-replies/8/'],
  ])
})

test('the teacher can answer a review and remove any reply, others only read', async () => {
  isEnrolled = false
  const replies = [{ id: 8, author: sam, body: 'Agreed', created_at }]
  reviews = [{ ...review(nour), replies }]
  logIn(teacher, 'teacher')
  openApp('/courses/7')
  await screen.findByRole('button', { name: 'Reply to Nour Student' })
  screen.getByRole('button', { name: 'Delete reply by Sam Student' })
  cleanup()

  store.dispatch(sessionChanged(null))
  openApp('/courses/7')
  await screen.findByText('Agreed')
  expect(screen.queryByRole('button', { name: /Reply to|Delete reply/ })).toBeNull()
})

const comment = (id: number, author: typeof sam, body: string): Comment => ({
  id,
  lesson: 10,
  author,
  body,
  replies: [],
  created_at,
})

test('comments can be posted, answered and edited', async () => {
  comments = [
    { ...comment(1, nour, 'Why?'), replies: [comment(2, sam, 'Because.')] },
  ]
  openApp('/courses/7/lessons/10')
  await screen.findByText('Because.')
  // Replies can't be answered, and other people's comments can't be changed
  expect(screen.getAllByRole('button', { name: /^Reply to/ })).toHaveLength(1)
  expect(
    screen.queryByRole('button', { name: 'Delete comment by Nour Student' }),
  ).toBeNull()

  await click('Post comment')
  await screen.findByText('Write something first.')
  await type('Add a comment', ' Thanks ')
  await click('Post comment')
  await waitFor(() => expect(writes).toHaveLength(1))

  await click('Reply to Nour Student')
  await type('Reply to Nour Student', 'Good question')
  onWrite = () => [400, { parent: 'Replies can only be one level deep.' }]
  await click('Post reply')
  await screen.findByText('Replies can only be one level deep.')
  onWrite = () => {}
  await click('Post reply')
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Post reply' })).toBeNull(),
  )

  await click('Edit your comment')
  await type('Edit your comment', 'Because it works.')
  await click('Save comment')
  await screen.findByRole('button', { name: 'Edit your comment' })
  expect(writes).toEqual([
    ['post', '/lessons/10/comments/', { body: 'Thanks' }],
    ['post', '/lessons/10/comments/', { body: 'Good question', parent: 1 }],
    ['post', '/lessons/10/comments/', { body: 'Good question', parent: 1 }],
    ['patch', '/comments/2/', { body: 'Because it works.' }],
  ])
})

test('the teacher can answer and remove comments', async () => {
  isEnrolled = false
  logIn(teacher, 'teacher')
  comments = [comment(1, nour, 'Why?')]
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  openApp('/courses/7/lessons/10')
  await screen.findByRole('button', { name: 'Reply to Nour Student' })
  await click('Delete comment by Nour Student')
  expect(writes).toHaveLength(0)
  confirm.mockReturnValue(true)
  await click('Delete comment by Nour Student')
  await waitFor(() => expect(writes).toEqual([['delete', '/comments/1/']]))
})

test('my courses opens the next lesson until every lesson is completed', async () => {
  openApp('/my-courses')
  expect(await href('Intro to Python')).toBe('/courses/7')
  expect(await href('Start Intro to Python')).toBe('/courses/7/lessons/10')
  cleanup()
  queryClient.clear()

  done = [10]
  openApp('/my-courses')
  expect(await href('Continue Intro to Python')).toBe('/courses/7/lessons/11')
  screen.getByText('1 of 2 completed')
  cleanup()
  queryClient.clear()

  done = [10, 11]
  openApp('/my-courses')
  await screen.findByText('Completed')
  expect(screen.queryByRole('link', { name: /^(Start|Continue)/ })).toBeNull()
})

test('my courses knows the next lesson as soon as one is marked', async () => {
  openApp('/my-courses')
  fireEvent.click(await screen.findByRole('link', { name: 'Start Intro to Python' }))
  onWrite = () => {
    done = [10]
  }
  await click('Mark as completed')
  await screen.findByRole('button', { name: 'Mark as not completed' })

  // Nothing the server says from now on arrives in time
  vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
  fireEvent.click(screen.getByRole('link', { name: 'My courses' }))
  expect(await href('Continue Intro to Python')).toBe('/courses/7/lessons/11')
})

test('my courses doesn’t link an unpublished course', async () => {
  isPublished = false
  openApp('/my-courses')
  const main = within(screen.getByRole('main'))
  await main.findByText('The teacher has unpublished this course for now.')
  expect(main.queryByRole('link')).toBeNull()
  cleanup()
  queryClient.clear()

  isEnrolled = false
  openApp('/my-courses')
  expect(await href('Browse courses')).toBe('/courses')
})
