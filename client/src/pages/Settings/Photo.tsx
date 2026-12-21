import { useMutation } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextField from '../../components/TextField/TextField'
import { removePhoto, uploadPhoto } from '../../features/profile/api'
import styles from './Settings.module.css'

const MAX_SIZE = 5 * 1024 * 1024 // Same limit as the API

function Photo({ avatar }: { avatar: string }) {
  const { t } = useTranslation()
  const [error, setError] = useState<string>()
  const saving = useMutation({
    mutationFn: (file: File | null) => (file ? uploadPhoto(file) : removePhoto()),
    onMutate: () => setError(undefined),
    onError: (failure) => setError(apiMessage(failure)),
  })
  // The API sends a stand-in picture when there is no photo
  const hasPhoto = !avatar.endsWith('/default_avatar.png')

  function onChoose({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0]
    if (!file) return
    if (file.size > MAX_SIZE) setError(t('validation.imageSize'))
    else saving.mutate(file)
    // Lets the same file be chosen again after an error
    target.value = ''
  }

  return (
    <div className={styles.photo}>
      <img src={avatar} alt={hasPhoto ? t('settings.yourPhoto') : t('settings.noPhoto')} />
      <div>
        <TextField
          label={hasPhoto ? t('settings.replacePhoto') : t('settings.addPhoto')}
          type="file"
          accept="image/*"
          hint={saving.isPending ? t('common.saving') : t('settings.photoHint')}
          error={error}
          disabled={saving.isPending}
          onChange={onChoose}
        />
        {hasPhoto && (
          <Button
            variant="quiet"
            disabled={saving.isPending}
            onClick={() => saving.mutate(null)}
          >
            {t('settings.removePhoto')}
          </Button>
        )}
      </div>
    </div>
  )
}

export default Photo
