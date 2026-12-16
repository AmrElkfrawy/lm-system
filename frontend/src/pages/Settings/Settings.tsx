import Button from '../../components/Button/Button'
import Message from '../../components/Message/Message'
import { useMe } from '../../features/profile/api'
import DeactivateForm from './DeactivateForm'
import PasswordForm from './PasswordForm'
import Photo from './Photo'
import ProfileForm from './ProfileForm'
import styles from './Settings.module.css'

function Settings() {
  const { data: me, isError, refetch } = useMe()

  return (
    <div className={styles.page}>
      <h1>Settings</h1>
      {isError && !me ? (
        <Message role="alert" title="We couldn’t load your settings">
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Message>
      ) : !me ? (
        <p role="status">Loading your settings…</p>
      ) : (
        <>
          <section className={styles.section}>
            <h2>Photo</h2>
            <Photo avatar={me.profile.avatar} />
          </section>
          <section className={styles.section}>
            <h2>Profile</h2>
            <p className={styles.muted}>You log in with {me.email}.</p>
            <ProfileForm me={me} />
          </section>
          <section className={styles.section}>
            <h2>Change password</h2>
            <p className={styles.muted}>
              This logs you out everywhere, including here.
            </p>
            <PasswordForm />
          </section>
          <section className={styles.section}>
            <h2>Deactivate account</h2>
            <p className={styles.muted}>
              You won’t be able to log in again unless an admin turns your account
              back on.{' '}
              {me.role === 'teacher'
                ? 'Your published courses stay online. Unpublish them first if you don’t want that.'
                : 'Your reviews and comments stay online.'}
            </p>
            <DeactivateForm />
          </section>
        </>
      )}
    </div>
  )
}

export default Settings
