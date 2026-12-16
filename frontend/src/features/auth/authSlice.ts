import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Session } from '../../types/auth'

type AuthState = { session: Session | null }

const initialState: AuthState = { session: null }

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionChanged(state, action: PayloadAction<Session | null>) {
      state.session = action.payload
    },
    tokensRefreshed(state, action: PayloadAction<NonNullable<Session['tokens']>>) {
      if (state.session) state.session.tokens = action.payload
    },
  },
})

export const { sessionChanged, tokensRefreshed } = authSlice.actions
export default authSlice.reducer
