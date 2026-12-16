import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router'
import './styles/global.css'
import App from './App.tsx'
import { queryClient, store } from './store/store.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
        <Toaster
          toastOptions={{
            style: { color: 'var(--text)', background: 'var(--surface)' },
          }}
        />
      </QueryClientProvider>
    </Provider>
  </StrictMode>,
)
