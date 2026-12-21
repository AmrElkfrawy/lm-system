import axios from 'axios'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import i18n from '../i18n'

function readErrors(error: unknown): Record<string, unknown> {
  const response = axios.isAxiosError(error) ? error.response : undefined
  if (!response)
    return { form: i18n.t('api.offline') }
  if (response.status === 429)
    return { form: i18n.t('api.tooMany') }
  if (response.status >= 500 || !response.data || typeof response.data !== 'object')
    return { form: i18n.t('api.server') }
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
