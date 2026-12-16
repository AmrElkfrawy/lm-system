import axios, { type InternalAxiosRequestConfig } from 'axios'
import { sessionChanged, tokensRefreshed } from '../features/auth/authSlice'
import { store } from '../store/store'

export const api = axios.create({ baseURL: '/api' })

const getTokens = () => store.getState().auth.session?.tokens

api.interceptors.request.use((config) => {
  const tokens = getTokens()
  if (tokens) config.headers.set('Authorization', `Bearer ${tokens.access}`)
  else config.headers.delete('Authorization')
  return config
})

async function refreshTokens(refresh: string) {
  // The user may log out or switch accounts while this request is running
  const isCurrent = () => getTokens()?.refresh === refresh
  try {
    const { data } = await axios.post('/api/auth/token/refresh/', { refresh })
    if (isCurrent()) store.dispatch(tokensRefreshed(data.tokens))
  } catch (error) {
    // Only a 4xx means the token is dead. Keep the session if the server is down.
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    if (!status || status >= 500) throw error
    if (isCurrent()) store.dispatch(sessionChanged(null))
  }
}

let refreshing: Promise<void> | null = null

api.interceptors.response.use(undefined, async (error) => {
  const config = error.config as
    | (InternalAxiosRequestConfig & { retried?: boolean })
    | undefined
  const tokens = getTokens()
  if (error.response?.status !== 401 || !config || config.retried || !tokens)
    throw error

  // Requests that fail together share one refresh
  refreshing ??= refreshTokens(tokens.refresh).finally(() => {
    refreshing = null
  })
  await refreshing

  // Retry even if the session ended: public pages still load without a token
  return api({ ...config, retried: true } as InternalAxiosRequestConfig)
})
