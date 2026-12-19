import type { Course, Person } from '../../types/course'

// shortcut: the API stores a price without a currency, so this assumes US dollars
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export const formatMoney = (amount: number | string) => money.format(Number(amount))

export const formatPrice = ({ is_free, price }: Pick<Course, 'is_free' | 'price'>) =>
  is_free ? 'Free' : formatMoney(price)

export const formatName = ({ first_name, last_name }: Person) =>
  `${first_name} ${last_name}`

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })
export const formatDate = (date: string) => dateFormat.format(new Date(date))

const timeFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
export const formatTime = (date: string) => timeFormat.format(new Date(date))

export const formatCount = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`

export function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  if (!hours) return `${minutes} min`
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
}
