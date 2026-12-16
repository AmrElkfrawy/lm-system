import { useMutation } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { apiMessage } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextField from '../../components/TextField/TextField'
import { removePhoto, uploadPhoto } from '../../features/profile/api'
import styles from './Settings.module.css'

const MAX_SIZE = 5 * 1024 * 1024 // Same limit as the API

function Photo({ avatar }: { avatar: string }) {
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
    if (file.size > MAX_SIZE) setError('Choose an image of 5 MB or less.')
    else saving.mutate(file)
    // Lets the same file be chosen again after an error
    target.value = ''
  }

  return (
    <div className={styles.photo}>
      <img src={avatar} alt={hasPhoto ? 'Your photo' : 'No photo yet'} />
      <div>
        <TextField
          label={hasPhoto ? 'Replace your photo' : 'Add a photo'}
          type="file"
          accept="image/*"
          hint={saving.isPending ? 'Saving…' : 'Square images look best, up to 5 MB.'}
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
            Remove photo
          </Button>
        )}
      </div>
    </div>
  )
}

export default Photo
