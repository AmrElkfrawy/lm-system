import axios, { type InternalAxiosRequestConfig } from 'axios'
import { loggedOut, sessionChanged, tokensRefreshed } from '../features/auth/authSlice'
import i18n from '../i18n'
import { store } from '../store/store'

export const api = axios.create({ baseURL: '/api' })

const getSession = () => store.getState().auth.session

async function refreshToken() {
  const userId = getSession()?.user.id
  // The user may log out or switch accounts while this request is running
  const isCurrent = () => getSession()?.user.id === userId
  try {
    // The browser adds the refresh token, which is in a cookie
    const { data } = await axios.post('/api/auth/token/refresh/')
    if (isCurrent()) store.dispatch(tokensRefreshed(data.tokens))
  } catch (error) {
    // Only a 4xx means the token is dead. Keep the session if the server is down.
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    if (!status || status >= 500) throw error
    if (isCurrent()) store.dispatch(sessionChanged(null))
  }
}

let refreshing: Promise<void> | null = null

// Requests that need a token at the same time share one refresh
function refresh() {
  refreshing ??= refreshToken().finally(() => {
    refreshing = null
  })
  return refreshing
}

export function logOut() {
  store.dispatch(loggedOut())
  // If this fails, the cookie stays until it expires, but the app won't use it
  axios.post('/api/auth/logout/').catch(() => {})
}

api.interceptors.request.use(async (config) => {
  // After a reload there is no token yet. Without one, public pages would load
  // as if nobody was logged in.
  while (getSession() && !getSession()?.tokens) await refresh()

  // The API writes its messages in this language
  config.headers.set('Accept-Language', i18n.resolvedLanguage)
  const tokens = getSession()?.tokens
  if (tokens) config.headers.set('Authorization', `Bearer ${tokens.access}`)
  else config.headers.delete('Authorization')
  return config
})

api.interceptors.response.use(undefined, async (error) => {
  const config = error.config as
    | (InternalAxiosRequestConfig & { retried?: boolean })
    | undefined
  if (error.response?.status !== 401 || !config || config.retried || !getSession())
    throw error

  await refresh()

  // Retry even if the session ended: public pages still load without a token
  return api({ ...config, retried: true } as InternalAxiosRequestConfig)
})
