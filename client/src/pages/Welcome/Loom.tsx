import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Loom.module.css'
import welcome from './Welcome.module.css'

// Eight threads that end as the logo, in the units of public/favicon.svg. Each one goes
// over the others in one half of the cloth, and that is the part the logo shows.
const PLACES = [7.75, 13.25, 18.75, 24.25]
const MIDDLE = 16
// How far from the middle the threads start (outside the panel), and end once woven
const START = 60
const END = 12

const variables = (values: Record<`--${string}`, number>) => values as CSSProperties

function Loom() {
  const { t, i18n } = useTranslation()
  const title = t('welcome.loomTitle', { returnObjects: true })
  // The two light green threads are the teacher's, the two white ones the student's
  const labels = t('welcome.loomThreads', { returnObjects: true })
  const section = useRef<HTMLElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [round, setRound] = useState(0)
  // The labelled threads come from the side without text
  const side = i18n.dir() === 'rtl' ? -1 : 1

  // Stands still while it is out of view
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => setIsPlaying(entries[entries.length - 1].intersectionRatio >= 0.5),
      { threshold: 0.5 },
    )
    observer.observe(section.current!)
    return () => observer.disconnect()
  }, [])

  // From the bottom. The left two show in the top half, the right two in the bottom half.
  const upright = PLACES.map((x, index) => (
    <Thread
      key={x}
      path={`M${x} ${MIDDLE + START}V${MIDDLE - END}`}
      skip={MIDDLE + START - PLACES[index < 2 ? 1 : 3]}
      order={index}
    />
  ))

  return (
    <section ref={section} className={styles.loom} data-playing={isPlaying}>
      <div>
        <h2 className={welcome.heading}>
          {title[0]} <span>{title[1]}</span>
        </h2>
        <p className={welcome.lead}>{t('welcome.loomLead')}</p>
      </div>
      {/* A new key starts the animations again, once the drawing has faded out */}
      <svg
        key={round}
        viewBox="-4 4 40 24"
        aria-hidden
        className={styles.drawing}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setRound(round + 1)
        }}
      >
        <clipPath id="loom-over">
          <path d={`M-40 -40H${MIDDLE}V${MIDDLE}H-40zM${MIDDLE} ${MIDDLE}H80V80H${MIDDLE}z`} />
        </clipPath>
        <g className={styles.cloth} style={variables({ '--side': side })}>
          {upright}
          {PLACES.map((y, index) => {
            const start = MIDDLE + side * START
            // The top two show in the right half, the bottom two in the left half
            const [left, right] = index < 2 ? PLACES.slice(2) : PLACES
            return (
              <g key={y} className={index < 2 ? styles.light : undefined}>
                <Thread
                  path={`M${start} ${y}H${MIDDLE - side * END}`}
                  skip={Math.abs(start - (side > 0 ? right : left))}
                  order={index + 4}
                />
                <text
                  x={MIDDLE + side * 18.5}
                  y={y}
                  className={styles.label}
                  style={variables({ '--order': index + 4 })}
                >
                  {labels[index]}
                </text>
              </g>
            )
          })}
          {/* The same upright threads again, only where they go over */}
          <g clipPath="url(#loom-over)">{upright}</g>
        </g>
      </svg>
    </section>
  )
}

// skip is the length between the start of the path and the part the logo shows
function Thread({ path, skip, order }: { path: string; skip: number; order: number }) {
  return (
    <g style={variables({ '--skip': skip, '--order': order })}>
      <path d={path} className={styles.edge} />
      <path d={path} className={styles.thread} />
    </g>
  )
}

export default Loom
