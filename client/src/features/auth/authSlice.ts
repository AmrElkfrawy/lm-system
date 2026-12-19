import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Session } from '../../types/auth'

type AuthState = {
  session: Session | null
  // The person ended the session themselves, so the next login shouldn't return to that page.
  // shortcut: lasts until the next login or reload, not only for the page they left; store that page if it matters
  loggedOut?: boolean
}

const initialState: AuthState = { session: null }

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionChanged(state, action: PayloadAction<Session | null>) {
      state.session = action.payload
      state.loggedOut = false
    },
    loggedOut(state) {
      state.session = null
      state.loggedOut = true
    },
    tokensRefreshed(state, action: PayloadAction<NonNullable<Session['tokens']>>) {
      if (state.session) state.session.tokens = action.payload
    },
  },
})

export const { loggedOut, sessionChanged, tokensRefreshed } = authSlice.actions
export default authSlice.reducer
