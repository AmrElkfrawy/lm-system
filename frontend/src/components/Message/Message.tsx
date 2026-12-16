import type { ReactNode } from 'react'
import styles from './Message.module.css'

type MessageProps = {
  title: string
  text?: string
  role?: 'alert' | 'status'
  children?: ReactNode
}

// For lists and pages that have nothing to show, or failed to load
function Message({ title, text, role, children }: MessageProps) {
  return (
    <div className={styles.message} role={role}>
      <p className={styles.title}>{title}</p>
      {text && <p className={styles.text}>{text}</p>}
      {children}
    </div>
  )
}

export default Message
