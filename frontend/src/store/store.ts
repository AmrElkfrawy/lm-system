import { configureStore } from '@reduxjs/toolkit'
import { QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useDispatch, useSelector } from 'react-redux'
import authReducer, { sessionChanged } from '../features/auth/authSlice'
import {
  readSession,
  SESSION_KEY,
  writeSession,
} from '../features/auth/sessionStorage'
import { applySavedTheme } from '../features/theme/theme'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx answer won't change by asking again
      retry: (failures, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined
        return failures < 2 && !(status && status < 500)
      },
    },
  },
})

export const store = configureStore({
  reducer: { auth: authReducer },
  preloadedState: { auth: { session: readSession() } },
})

export type RootState = ReturnType<typeof store.getState>

export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()

let previous = store.getState().auth.session
store.subscribe(() => {
  const { session } = store.getState().auth
  if (session === previous) return
  const userChanged = session?.user.id !== previous?.user.id
  previous = session
  // Never show one user's data to the next: drop it all and reload what's on screen
  if (userChanged) {
    queryClient.resetQueries()
    applySavedTheme(session?.user.id)
  }
  writeSession(session)
})

// Log in and out in every open tab at once. A null key means storage was cleared.
window.addEventListener('storage', (event) => {
  if (event.key !== SESSION_KEY && event.key !== null) return
  const stored = readSession()
  const current = store.getState().auth.session
  // Another user needs another token. The next API call fetches it.
  const tokens = stored?.user.id === current?.user.id ? current?.tokens : undefined
  store.dispatch(sessionChanged(stored && { ...stored, tokens }))
})
