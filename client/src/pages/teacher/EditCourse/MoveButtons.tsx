import { useIsMutating, useMutation } from '@tanstack/react-query'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { apiMessage } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import { saveOrder } from '../../../features/teaching/api'
import { moveItem } from '../../../features/teaching/order'

type MoveButtonsProps = {
  kind: 'sections' | 'lessons'
  items: { id: number; title: string; order: number }[]
  index: number
}

function MoveButtons({ kind, items, index }: MoveButtonsProps) {
  const { t } = useTranslation()
  const up = useRef<HTMLButtonElement>(null)
  const down = useRef<HTMLButtonElement>(null)
  const pressed = useRef<HTMLButtonElement>(null)
  // One move at a time on the whole page, because the next one needs the new order
  const isMoving = useIsMutating({ mutationKey: ['move'] }) > 0
  const { mutate } = useMutation({
    mutationKey: ['move'],
    mutationFn: (step: 1 | -1) => saveOrder(kind, moveItem(items, index, step)),
    onError: (error) => toast.error(apiMessage(error)),
  })

  // A button loses focus when it is disabled or moved, so keyboard users need it back
  useEffect(() => {
    const button = pressed.current
    if (isMoving || !button) return
    pressed.current = null
    const focused = document.activeElement
    if (focused !== document.body && focused !== button) return
    const other = button === up.current ? down.current : up.current
    ;(button.disabled ? other : button)?.focus()
  }, [isMoving, index])

  if (items.length < 2) return null

  const { title } = items[index]
  return (
    <>
      <Button
        ref={up}
        variant="quiet"
        aria-label={t('teach.moveUpName', { title })}
        title={t('teach.moveUp')}
        disabled={isMoving || index === 0}
        onClick={(event) => {
          pressed.current = event.currentTarget
          mutate(-1)
        }}
      >
        <ArrowUp size={20} aria-hidden />
      </Button>
      <Button
        ref={down}
        variant="quiet"
        aria-label={t('teach.moveDownName', { title })}
        title={t('teach.moveDown')}
        disabled={isMoving || index === items.length - 1}
        onClick={(event) => {
          pressed.current = event.currentTarget
          mutate(1)
        }}
      >
        <ArrowDown size={20} aria-hidden />
      </Button>
    </>
  )
}

export default MoveButtons
