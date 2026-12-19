import { BookOpen } from 'lucide-react'
import styles from './Thumbnail.module.css'

// Decorative: the course title is always next to it
function Thumbnail({ src }: { src: string | null }) {
  return (
    <div className={styles.thumbnail}>
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <BookOpen size={36} strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  )
}

export default Thumbnail
