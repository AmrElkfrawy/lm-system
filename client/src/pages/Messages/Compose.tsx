import { useMutation } from '@tanstack/react-query'
import { Paperclip } from 'lucide-react'
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextAreaField from '../../components/TextAreaField/TextAreaField'
import { sendMessage } from '../../features/messaging/api'
import { ATTACHMENTS, checkAttachment } from '../../features/messaging/files'
import styles from './Messages.module.css'

type Fields = { text: HTMLTextAreaElement; file: HTMLInputElement }
type Draft = { text: string; file?: File; putBack: () => void }

function Compose({ chatId }: { chatId: number }) {
  const { t } = useTranslation()
  const form = useRef<HTMLFormElement>(null)
  const [error, setError] = useState<string>()
  const [fileName, setFileName] = useState('')
  const sending = useMutation({
    // Messages typed quickly are sent one by one, in order
    scope: { id: `chat-${chatId}` },
    mutationFn: (draft: Draft) => sendMessage(chatId, draft),
    onError: (failure, draft) => {
      setError(apiMessage(failure))
      draft.putBack()
    },
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { text: box, file: picker } = event.currentTarget
      .elements as unknown as Fields
    const text = box.value.trim()
    const files = picker.files
    const file = files?.[0]
    const problem = file
      ? checkAttachment(file)
      : text
        ? undefined
        : t('validation.messageEmpty')
    setError(problem)
    if (problem) return

    function putBack() {
      box.value = [text, box.value].filter(Boolean).join('\n')
      if (file && !picker.files?.length) {
        picker.files = files
        setFileName(file.name)
      }
    }
    // Clear the form now, so the next message can be typed while this one is sent
    event.currentTarget.reset()
    sending.mutate({ text, file, putBack })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter also confirms a word in some languages' keyboards
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing)
      return
    event.preventDefault()
    form.current?.requestSubmit()
  }

  return (
    <form
      ref={form}
      className={styles.compose}
      noValidate
      onSubmit={onSubmit}
      onReset={() => setFileName('')}
    >
      <TextAreaField
        label={t('messages.yourMessage')}
        name="text"
        rows={2}
        error={error}
        onKeyDown={onKeyDown}
      />
      <div className={styles.send}>
        <label className={styles.attach}>
          <Paperclip size={20} aria-hidden />
          <bdi>{fileName || t('messages.attach')}</bdi>
          <input
            type="file"
            name="file"
            aria-label={t('messages.attach')}
            accept={ATTACHMENTS}
            onChange={({ target }) => setFileName(target.files?.[0]?.name ?? '')}
          />
        </label>
        <Button type="submit">{sending.isPending ? t('messages.sending') : t('messages.send')}</Button>
      </div>
    </form>
  )
}

export default Compose
