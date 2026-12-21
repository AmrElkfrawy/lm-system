import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './GoogleButton.module.css'

// The part of Google's sign-in script used here
type GoogleId = {
  initialize(config: {
    client_id: string
    callback: (response: { credential: string }) => void
  }): void
  renderButton(
    parent: HTMLElement,
    options: { text: string; width: number; locale?: string },
  ): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let loading: Promise<GoogleId> | undefined

// Loads Google's script once, and only on the pages that show the button
function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const ready = () => resolve(window.google!.accounts.id)
    if (window.google) return ready()
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = ready
    script.onerror = reject
    document.head.append(script)
  })
  return loading
}

type GoogleButtonProps = { onCredential: (credential: string) => void }

// Google's own button, then an "or" line. Hidden when no client ID is set.
function GoogleButton({ onCredential }: GoogleButtonProps) {
  const clientId: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID
  const ref = useRef<HTMLDivElement>(null)
  const [isBlocked, setBlocked] = useState(false)
  const signIn = useEffectEvent(onCredential)
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage

  useEffect(() => {
    if (!clientId) return
    let isShown = true
    loadGoogle().then(
      (google) => {
        const parent = ref.current
        if (!isShown || !parent) return
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => signIn(credential),
        })
        // Google's button is at most 400px wide
        google.renderButton(parent, {
          text: 'continue_with',
          width: Math.min(400, parent.offsetWidth),
          locale: language,
        })
      },
      // An ad blocker or no connection: the email form still works
      () => setBlocked(true),
    )
    return () => {
      isShown = false
    }
  }, [clientId, language])

  if (!clientId || isBlocked) return null
  return (
    <div className={styles.google}>
      <div ref={ref} className={styles.button} />
      <p className={styles.or}>{t('auth.or')}</p>
    </div>
  )
}

export default GoogleButton
