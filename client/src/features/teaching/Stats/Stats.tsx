import { useTranslation } from 'react-i18next'
import Button from '../../../components/Button/Button'
import Message from '../../../components/Message/Message'
import { locale } from '../../../i18n'
import { formatMoney } from '../../courses/format'
import { useTeachingStats } from '../api'
import styles from './Stats.module.css'

// A month comes as a date without a time, which JavaScript reads as UTC
const formatMonth = (month: string) =>
  new Intl.DateTimeFormat(locale(), {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(month))
const formatNumber = (count: number) => count.toLocaleString(locale())

const tiles = [
  { key: 'students', format: formatNumber },
  { key: 'earnings', format: formatMoney },
] as const

function Stats() {
  const { t } = useTranslation()
  const { data: stats, isError, refetch } = useTeachingStats()

  if (isError)
    return (
      <Message role="alert" title={t('teach.statsError')}>
        <Button variant="secondary" onClick={() => refetch()}>
          {t('common.tryAgain')}
        </Button>
      </Message>
    )
  if (!stats) return null

  const { months } = stats
  const thisMonth = months[months.length - 1]
  return (
    <section className={styles.stats} aria-label={t('teach.statsLabel')}>
      <div className={styles.tiles}>
        {tiles.map(({ key, format }) => {
          const highest = Math.max(...months.map((month) => month[key])) || 1
          return (
            <div key={key} className={styles.tile}>
              <p className={styles.label}>{t(`teach.${key}`)}</p>
              <p className={styles.value}>{format(stats[key])}</p>
              <p className={styles.muted}>
                {t('teach.thisMonth', { value: format(thisMonth[key]) })}
              </p>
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
        <summary>{t('teach.monthByMonth')}</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('teach.month')}</th>
              <th scope="col">{t('teach.newStudents')}</th>
              <th scope="col">{t('teach.earnings')}</th>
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
