import i18n, { locale } from '../../i18n'
import type { Course, Person } from '../../types/course'

// Each call reads the language, so the text follows it when it changes

// shortcut: the API stores a price without a currency, so this assumes US dollars.
// The same in Arabic: "$10.00" stays in one piece in right-to-left text, "US$" doesn't.
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export const formatMoney = (amount: number | string) => money.format(Number(amount))

export const formatPrice = ({ is_free, price }: Pick<Course, 'is_free' | 'price'>) =>
  is_free ? i18n.t('common.free') : formatMoney(price)

export const formatName = ({ first_name, last_name }: Person) =>
  `${first_name} ${last_name}`

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(new Date(date))

export const formatTime = (date: string) =>
  new Intl.DateTimeFormat(locale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date))

export function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  if (!hours) return i18n.t('duration.minutes', { minutes })
  return minutes % 60
    ? i18n.t('duration.hoursMinutes', { hours, minutes: minutes % 60 })
    : i18n.t('duration.hours', { hours })
}
