import Button from '../../../components/Button/Button'
import Message from '../../../components/Message/Message'
import { formatMoney } from '../../courses/format'
import { useTeachingStats } from '../api'
import styles from './Stats.module.css'

// A month comes as a date without a time, which JavaScript reads as UTC
const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const formatMonth = (month: string) => monthFormat.format(new Date(month))
const formatNumber = (count: number) => count.toLocaleString('en-US')

const tiles = [
  { key: 'students', label: 'Students', format: formatNumber },
  { key: 'earnings', label: 'Earnings', format: formatMoney },
] as const

function Stats() {
  const { data: stats, isError, refetch } = useTeachingStats()

  if (isError)
    return (
      <Message role="alert" title="We couldn’t load your stats">
        <Button variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </Message>
    )
  if (!stats) return null

  const { months } = stats
  const thisMonth = months[months.length - 1]
  return (
    <section className={styles.stats} aria-label="Students and earnings">
      <div className={styles.tiles}>
        {tiles.map(({ key, label, format }) => {
          const highest = Math.max(...months.map((month) => month[key])) || 1
          return (
            <div key={key} className={styles.tile}>
              <p className={styles.label}>{label}</p>
              <p className={styles.value}>{format(stats[key])}</p>
              <p className={styles.muted}>+{format(thisMonth[key])} this month</p>
              {/* The table below gives the same numbers to screen readers */}
              <div className={styles.chart} aria-hidden="true">
                {months.map((month) => (
                  <span
                    key={month.month}
                    className={styles.column}
                    title={`${formatMonth(month.month)}: ${format(month[key])}`}
                  >
                    <span
                      className={styles.bar}
                      // At least 2px, so a small month doesn't look like none
                      style={{
                        height: month[key]
                          ? `max(2px, ${(month[key] / highest) * 100}%)`
                          : 0,
                      }}
                    />
                  </span>
                ))}
              </div>
              <p className={`${styles.axis} ${styles.muted}`} aria-hidden="true">
                <span>{formatMonth(months[0].month)}</span>
                <span>{formatMonth(thisMonth.month)}</span>
              </p>
            </div>
          )
        })}
      </div>

      <details className={styles.details}>
        <summary>Month by month</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">New students</th>
              <th scope="col">Earnings</th>
            </tr>
          </thead>
          <tbody>
            {months.toReversed().map((month) => (
              <tr key={month.month}>
                <th scope="row">{formatMonth(month.month)}</th>
                <td>{formatNumber(month.students)}</td>
                <td>{formatMoney(month.earnings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

export default Stats
