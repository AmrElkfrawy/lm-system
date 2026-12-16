import { configureStore } from '@reduxjs/toolkit'
import { QueryClient } from '@tanstack/react-query'
import { useDispatch, useSelector } from 'react-redux'
import authReducer, { sessionChanged } from '../features/auth/authSlice'
import {
  readSession,
  SESSION_KEY,
  writeSession,
} from '../features/auth/sessionStorage'

export const queryClient = new QueryClient()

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
  // Never show one user's cached data to the next
  if (session?.user.id !== previous?.user.id) queryClient.clear()
  previous = session
  writeSession(session)
})

// Log in and out in every open tab at once. A null key means storage was cleared.
window.addEventListener('storage', (event) => {
  if (event.key === SESSION_KEY || event.key === null)
    store.dispatch(sessionChanged(readSession()))
})
