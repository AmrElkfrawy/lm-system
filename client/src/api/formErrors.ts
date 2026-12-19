import axios from 'axios'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'

function readErrors(error: unknown): Record<string, unknown> {
  const response = axios.isAxiosError(error) ? error.response : undefined
  if (!response)
    return { form: 'Can’t reach the server. Check your connection and try again.' }
  if (response.status === 429)
    return { form: 'Too many attempts. Please try again later.' }
  if (response.status >= 500 || !response.data || typeof response.data !== 'object')
    return { form: 'Something went wrong on the server. Please try again.' }
  return response.data
}

// For actions without a form, such as delete buttons
export const apiMessage = (error: unknown) =>
  Object.values(readErrors(error)).flat().join(' ')

// Puts each API message under its field, and any other message above the button
export function showApiErrors<T extends FieldValues>(
  error: unknown,
  form: Pick<UseFormReturn<T>, 'getValues' | 'setError'>,
) {
  const fields = form.getValues()
  const other: string[] = []
  for (const [name, value] of Object.entries(readErrors(error))) {
    const message = [value].flat().join(' ')
    if (name in fields)
      form.setError(name as Path<T>, { message }, { shouldFocus: true })
    else other.push(message)
  }
  if (other.length) form.setError('root', { message: other.join(' ') })
}
