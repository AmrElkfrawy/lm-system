import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { api } from '../../api/client'
import { sessionChanged } from '../../features/auth/authSlice'
import { queryClient, store } from '../../store/store'
import { openApp } from '../../testApp'
import type { Me } from '../../types/profile'

const tags = [
  { id: 1, name: 'Design' },
  { id: 2, name: 'Python' },
]
const noPhoto = 'http://media.test/media/default_avatar.png'
const person = { id: 1, email: 'sam@example.com', first_name: 'Sam', last_name: 'Lee' }
const student: Me = {
  ...person,
  role: 'student',
  profile: {
    bio: '',
    avatar: noPhoto,
    education_level: 'master',
    learning_goal: '',
    interests: [tags[0]],
  },
}
const teacher: Me = {
  ...person,
  role: 'teacher',
  profile: {
    bio: '',
    avatar: noPhoto,
    headline: 'Python teacher',
    years_of_experience: 3,
    website: '',
    linkedin: '',
    is_verified: false,
    skills: [],
  },
}

let me: Me
let tagStatus: number
let writes: { method?: string; url?: string; body?: unknown }[]
let onWrite: () => [number, unknown]

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  let answer: [number, unknown] = [200, []]
  if (config.method !== 'get') {
    const { method, url, data } = config
    const body = typeof data === 'string' ? JSON.parse(data) : data
    writes.push({ method, url, body })
    answer = onWrite()
  } else if (config.url === '/auth/me/') answer = [200, { user: me }]
  else if (config.url === '/auth/interests/' || config.url === '/auth/skills/')
    answer = [tagStatus, tags]
  const [status, data] = answer
  const response = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return response
  throw new AxiosError('failed', undefined, config, {}, response)
}

function logIn(user: Me) {
  me = user
  store.dispatch(
    sessionChanged({ tokens: { access: 'a' }, user }),
  )
}

beforeEach(() => {
  writes = []
  tagStatus = 200
  onWrite = () => [200, { user: me }]
  store.dispatch(sessionChanged(null))
  logIn(student)
  queryClient.clear()
})
afterEach(cleanup)

const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }))
const type = async (label: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } })

test('a student saves their profile, and the session gets the new name', async () => {
  openApp('/my-courses')
  await click('Account: Sam Lee')
  fireEvent.click(screen.getByRole('link', { name: 'Profile' }))
  await screen.findByRole('checkbox', { name: 'Python' })
  expect(screen.queryByLabelText('Headline')).toBeNull()
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Design' }).checked).toBe(true)

  await type('First name', ' ')
  await click('Save profile')
  await screen.findByText('This field is required.')
  expect(writes).toHaveLength(0)

  await type('First name', 'Samira')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Design' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Python' }))
  onWrite = () => {
    me = { ...student, first_name: 'Samira' } as Me
    return [200, { user: me }]
  }
  await click('Save profile')
  await waitFor(() =>
    expect(store.getState().auth.session?.user.first_name).toBe('Samira'),
  )
  await screen.findByRole('button', { name: 'Account: Samira Lee' })
  expect(store.getState().auth.session?.tokens).toEqual({ access: 'a' })
  expect(writes).toEqual([
    {
      method: 'patch',
      url: '/auth/me/',
      body: {
        first_name: 'Samira',
        last_name: 'Lee',
        bio: '',
        education_level: 'master',
        learning_goal: '',
        interests: [2],
      },
    },
  ])
})

test('a teacher has their own fields, and API errors show under them', async () => {
  logIn(teacher)
  openApp('/teach/profile')
  await type('Website', 'example.com')
  await type('Years of experience', 'many')
  await click('Save profile')
  await screen.findByText('Enter the full address, such as https://example.com.')
  await screen.findByText('Enter a whole number, such as 5.')
  expect(writes).toHaveLength(0)

  await type('Website', 'https://example')
  await type('Years of experience', '4')
  onWrite = () => [400, { website: ['Enter a valid URL.'] }]
  await click('Save profile')
  await screen.findByText('Enter a valid URL.')
  expect(writes[0].body).toEqual({
    first_name: 'Sam',
    last_name: 'Lee',
    bio: '',
    headline: 'Python teacher',
    years_of_experience: '4',
    website: 'https://example',
    linkedin: '',
    skills: [],
  })
})

test('saving keeps the chosen interests when their list can’t load', async () => {
  tagStatus = 400
  openApp('/profile')
  await screen.findByText('We couldn’t load the list of interests.')
  await click('Save profile')
  await waitFor(() => expect(writes[0]?.body).toMatchObject({ interests: [1] }))
})

test('a photo can be added and removed', async () => {
  openApp('/profile')
  const choose = async (label: string, size: number) => {
    const file = new File(['x'], 'me.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: size })
    fireEvent.change(await screen.findByLabelText(label), {
      target: { files: [file] },
    })
  }
  await choose('Add a photo', 5 * 1024 * 1024 + 1)
  await screen.findByText('Choose an image of 5 MB or less.')
  expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull()
  expect(writes).toHaveLength(0)

  const setAvatar = (avatar: string) => () => {
    me = { ...student, profile: { ...student.profile, avatar } }
    return [200, {}] as [number, unknown]
  }
  onWrite = setAvatar('http://media.test/media/avatars/me.png')
  await choose('Add a photo', 1000)
  const photo = await screen.findByAltText<HTMLImageElement>('Your photo')
  expect(photo.src).toContain('/avatars/me.png')
  const menu = screen.getByRole('button', { name: 'Account: Sam Lee' })
  expect(menu.querySelector('img')?.src).toContain('/avatars/me.png')
  expect((writes[0].body as FormData).get('avatar')).toBeInstanceOf(File)

  onWrite = setAvatar(noPhoto)
  await click('Remove photo')
  await screen.findByAltText('No photo yet')
  expect(writes[1]).toMatchObject({ method: 'delete', url: '/auth/me/avatar/' })
})

test('changing the password logs out', async () => {
  openApp('/profile/password')
  await type('Current password', 'old-password')
  await type('New password', 'new-password')
  await type('Confirm new password', 'different')
  await click('Change password')
  await screen.findByText('Passwords do not match.')
  expect(writes).toHaveLength(0)

  await type('Confirm new password', 'new-password')
  onWrite = () => [400, { old_password: ['Current password is incorrect.'] }]
  await click('Change password')
  await screen.findByText('Current password is incorrect.')

  onWrite = () => [200, {}]
  await click('Change password')
  await screen.findByRole('heading', { level: 1, name: 'Log in' })
  expect(store.getState().auth.session).toBeNull()
  expect(writes[1].body).toEqual({
    old_password: 'old-password',
    new_password: 'new-password',
    confirm_password: 'new-password',
  })
})

test('deactivating needs the password, then logs out', async () => {
  openApp('/profile/deactivate')
  await click('Deactivate account')
  await screen.findByText('Enter your password.')
  expect(writes).toHaveLength(0)
  await type('Your password', 'my-password')
  await click('Deactivate account')
  await screen.findByRole('heading', { level: 1, name: 'Log in' })
  expect(writes).toEqual([
    { method: 'post', url: '/auth/deactivate/', body: { password: 'my-password' } },
  ])
})

test.each([
  [student, ''],
  [teacher, '/teach'],
])('the account menu opens the profile and settings', async (user, area) => {
  logIn(user)
  openApp('/')
  // The welcome page sends you on to your own courses
  await screen.findByRole('heading', { level: 1, name: /^(My|Your) courses$/ })

  // Found again each time, because the teacher area has its own header
  const button = () => screen.getByRole('button', { name: 'Account: Sam Lee' })
  const links = () =>
    [...button().parentElement!.querySelectorAll('a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
    ])
  expect(links()).toEqual([])
  fireEvent.click(button())
  expect(links()).toEqual([
    ['Profile', `${area}/profile`],
    ['Settings', `${area}/settings`],
  ])

  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(links()).toEqual([])
  fireEvent.click(button())
  fireEvent.pointerDown(document.body)
  expect(links()).toEqual([])

  // The profile lists its three pages on the side
  for (const [link, title] of [
    ['Settings', 'Settings'],
    ['Profile', 'Edit profile'],
    ['Change password', 'Change password'],
    ['Deactivate account', 'Deactivate account'],
    ['Edit profile', 'Edit profile'],
  ]) {
    if (link === 'Settings' || link === 'Profile') fireEvent.click(button())
    fireEvent.click(screen.getByRole('link', { name: link }))
    await screen.findByRole('heading', { level: 1, name: title })
    expect(links()).toEqual([])
  }
})

test('each user keeps their own theme, and visitors get the system theme', async () => {
  const theme = () => document.documentElement.dataset.theme
  openApp('/settings')
  const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })
  await screen.findByRole('heading', { level: 1, name: 'Settings' })
  expect(radio('System default').checked).toBe(true)

  fireEvent.click(radio('Dark'))
  expect(theme()).toBe('dark')
  act(() => void store.dispatch(sessionChanged(null)))
  expect(theme()).toBeUndefined()
  act(() => logIn({ ...student, id: 2 }))
  expect(theme()).toBeUndefined()
  act(() => logIn(student))
  expect(theme()).toBe('dark')

  await screen.findByRole('heading', { level: 1, name: 'Settings' })
  expect(radio('Dark').checked).toBe(true)
  fireEvent.click(radio('System default'))
  expect(theme()).toBeUndefined()
})
