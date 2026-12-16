import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, expect, test } from 'vitest'
import { sessionChanged } from '../features/auth/authSlice'
import { store } from '../store/store'
import type { Session } from '../types/auth'
import { api } from './client'

const session: Session = {
  tokens: { access: 'old', refresh: 'r1' },
  user: {
    id: 1,
    email: 'sam@example.com',
    first_name: 'Sam',
    last_name: 'Student',
    role: 'student',
  },
}

let refreshCalls = 0
let refreshStatus = 200 // 0 means the server can't be reached
let duringRefresh = () => {}
let sentTokens: unknown[] = []

function reply(config: InternalAxiosRequestConfig, status: number, data = {}) {
  const response = { data, status, statusText: '', headers: {}, config }
  if (status === 200) return response
  throw new AxiosError('failed', undefined, config, {}, status ? response : undefined)
}

// Public data loads without a token, but a token that isn't "new" gets a 401
async function fakeServer(config: InternalAxiosRequestConfig) {
  if (config.url?.includes('token/refresh')) {
    refreshCalls++
    await Promise.resolve()
    duringRefresh()
    return reply(config, refreshStatus, {
      tokens: { access: 'new', refresh: 'r1' },
    })
  }
  const token = config.headers.get('Authorization')
  sentTokens.push(token ?? null)
  return reply(config, !token || token === 'Bearer new' ? 200 : 401)
}

axios.defaults.adapter = fakeServer
api.defaults.adapter = fakeServer

beforeEach(() => {
  refreshCalls = 0
  refreshStatus = 200
  duringRefresh = () => {}
  sentTokens = []
  store.dispatch(sessionChanged(session))
})

const current = () => store.getState().auth.session

test('refreshes once for requests that fail together, then retries them', async () => {
  await Promise.all([api.get('/a/'), api.get('/b/')])
  expect(refreshCalls).toBe(1)
  expect(sentTokens).toEqual(['Bearer old', 'Bearer old', 'Bearer new', 'Bearer new'])
  expect(JSON.parse(localStorage.getItem('session')!).tokens.access).toBe('new')
})

test('logs out when the refresh token is rejected, and retries without a token', async () => {
  refreshStatus = 400
  await api.get('/courses/')
  expect(current()).toBeNull()
  expect(localStorage.getItem('session')).toBeNull()
  expect(sentTokens).toEqual(['Bearer old', null])
})

test.each([0, 500])('stays logged in when the refresh fails with %i', async (status) => {
  refreshStatus = status
  await expect(api.get('/a/')).rejects.toThrow()
  expect(current()).toEqual(session)
})

test('does not give a refreshed token to a user who logged in meanwhile', async () => {
  const other: Session = {
    tokens: { access: 'new', refresh: 'r2' },
    user: { ...session.user, id: 2 },
  }
  duringRefresh = () => store.dispatch(sessionChanged(other))
  await api.get('/a/')
  expect(current()).toEqual(other)
})

test('retries only once', async () => {
  api.defaults.adapter = async (config) => reply(config, 401)
  await expect(api.get('/a/')).rejects.toThrow()
  expect(refreshCalls).toBe(1)
  api.defaults.adapter = fakeServer
})
