import { api } from '../../api/client'
import { store } from '../../store/store'
import type { ChatEvent } from '../../types/messaging'

const MAX_WAIT_MS = 30_000

type OnChange = (event?: ChatEvent) => void

// Keeps a socket open until the returned function is called. Calls onChange for
// each event, and without one after connecting, because events may have been missed.
export function openSocket(path: string, onChange: OnChange) {
  let stop = start(path, onChange)

  // Browsers keep a page you left for the back button, with its sockets open.
  // Without this, the person would still look online.
  const onHide = () => stop()
  const onShow = ({ persisted }: PageTransitionEvent) => {
    if (persisted) stop = start(path, onChange)
  }
  window.addEventListener('pagehide', onHide)
  window.addEventListener('pageshow', onShow)

  return () => {
    window.removeEventListener('pagehide', onHide)
    window.removeEventListener('pageshow', onShow)
    stop()
  }
}

function start(path: string, onChange: OnChange) {
  let socket: WebSocket | undefined
  let timer: number | undefined
  let failures = 0
  let isStopped = false

  function retry() {
    if (isStopped) return
    timer = window.setTimeout(connect, Math.min(MAX_WAIT_MS, 1000 * 2 ** failures++))
  }

  async function connect() {
    try {
      // A socket can't refresh an expired access token, but any API call does
      await api.get('/conversations/unread-count/')
    } catch {
      return retry()
    }
    const token = store.getState().auth.session?.tokens?.access
    if (isStopped || !token) return

    const origin = window.location.origin.replace(/^http/, 'ws')
    socket = new WebSocket(`${origin}/ws/${path}/?token=${token}`)
    socket.onopen = () => {
      failures = 0
      onChange()
    }
    socket.onmessage = ({ data }) => onChange(JSON.parse(data))
    socket.onclose = retry
  }

  connect()
  return () => {
    isStopped = true
    window.clearTimeout(timer)
    socket?.close()
  }
}
