import { useTranslation } from 'react-i18next'
import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { useMe } from '../../features/profile/api'
import Photo from './Photo'
import ProfileForm from './ProfileForm'
import styles from './Settings.module.css'

function EditProfile() {
  const { t } = useTranslation()
  const { data: me, isError, refetch } = useMe()

  return (
    <div className={styles.page}>
      <h1>{t('settings.editProfile')}</h1>
      {isError && !me ? (
        <Message role="alert" title={t('settings.loadError')}>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.tryAgain')}
          </Button>
        </Message>
      ) : !me ? (
        <p role="status">{t('settings.loading')}</p>
      ) : (
        <>
          <p className={styles.muted}>
            {t('settings.logsInWith', { email: me.email })}
          </p>
          <Photo avatar={me.profile.avatar} />
          <ProfileForm me={me} />
        </>
      )}
    </div>
  )
}

export default EditProfile
