import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { useMe } from '../../features/profile/api'
import Photo from './Photo'
import ProfileForm from './ProfileForm'
import styles from './Settings.module.css'

function EditProfile() {
  const { data: me, isError, refetch } = useMe()

  return (
    <div className={styles.page}>
      <h1>Edit profile</h1>
      {isError && !me ? (
        <Message role="alert" title="We couldn’t load your profile">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !me ? (
        <p role="status">Loading your profile…</p>
      ) : (
        <>
          <p className={styles.muted}>You log in with {me.email}.</p>
          <Photo avatar={me.profile.avatar} />
          <ProfileForm me={me} />
        </>
      )}
    </div>
  )
}

export default EditProfile
