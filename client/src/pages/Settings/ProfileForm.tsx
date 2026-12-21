import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { showApiErrors } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import SelectField from '../../components/SelectField/SelectField'
import TextAreaField from '../../components/TextAreaField/TextAreaField'
import TextField from '../../components/TextField/TextField'
import { nameSchema } from '../../features/auth/schemas'
import { updateProfile, useTags } from '../../features/profile/api'
import { say } from '../../i18n'
import type { Me } from '../../types/profile'
import styles from './Settings.module.css'
import TagPicker from './TagPicker'

const line = z.string().trim().max(255, say('validation.maxLength', { max: 255 }))
const link = z
  .string()
  .trim()
  .regex(/^(https?:\/\/\S+)?$/i, say('validation.link'))

// Both roles share one form. The other role's fields stay empty and are not sent.
const schema = z.object({
  first_name: nameSchema,
  last_name: nameSchema,
  bio: z.string().trim(),
  tags: z.array(z.number()),
  education_level: z.string(),
  learning_goal: line,
  headline: line,
  years_of_experience: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, say('validation.wholeNumber')),
  website: link,
  linkedin: link,
})

type Values = z.output<typeof schema>

const getDefaults = (me: Me): Values => ({
  first_name: me.first_name,
  last_name: me.last_name,
  bio: me.profile.bio,
  tags: (me.role === 'student' ? me.profile.interests : me.profile.skills).map(
    ({ id }) => id,
  ),
  education_level: '',
  learning_goal: '',
  headline: '',
  website: '',
  linkedin: '',
  ...(me.role === 'student' && {
    education_level: me.profile.education_level,
    learning_goal: me.profile.learning_goal,
  }),
  ...(me.role === 'teacher' && {
    headline: me.profile.headline,
    website: me.profile.website,
    linkedin: me.profile.linkedin,
  }),
  years_of_experience: String(
    me.role === 'teacher' ? me.profile.years_of_experience : 0,
  ),
})

function toRequest(role: Me['role'], values: Values) {
  const { first_name, last_name, bio, tags } = values
  const shared = { first_name, last_name, bio }
  if (role === 'student') {
    const { education_level, learning_goal } = values
    return { ...shared, education_level, learning_goal, interests: tags }
  }
  const { headline, years_of_experience, website, linkedin } = values
  return {
    ...shared,
    headline,
    years_of_experience,
    website,
    linkedin,
    skills: tags,
  }
}

function ProfileForm({ me }: { me: Me }) {
  const { t } = useTranslation()
  const isStudent = me.role === 'student'
  const tags = useTags(isStudent ? 'interests' : 'skills')
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: getDefaults(me),
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await updateProfile(toRequest(me.role, values))
      toast.success(t('settings.profileSaved'))
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <div className={styles.row}>
        <TextField
          label={t('common.firstName')}
          autoComplete="given-name"
          error={errors.first_name?.message}
          {...form.register('first_name')}
        />
        <TextField
          label={t('common.lastName')}
          autoComplete="family-name"
          error={errors.last_name?.message}
          {...form.register('last_name')}
        />
      </div>
      {!isStudent && (
        <TextField
          label={t('settings.headline')}
          hint={t('settings.headlineHint')}
          error={errors.headline?.message}
          {...form.register('headline')}
        />
      )}
      <TextAreaField
        label={t('settings.aboutYou')}
        error={errors.bio?.message}
        {...form.register('bio')}
      />

      {isStudent ? (
        <>
          <SelectField
            label={t('settings.education')}
            error={errors.education_level?.message}
            {...form.register('education_level')}
          >
            <option value="">{t('settings.educationNone')}</option>
            <option value="high_school">{t('settings.highSchool')}</option>
            <option value="bachelor">{t('settings.bachelor')}</option>
            <option value="master">{t('settings.master')}</option>
            <option value="phd">{t('settings.phd')}</option>
            <option value="other">{t('settings.other')}</option>
          </SelectField>
          <TextField
            label={t('settings.learningGoal')}
            error={errors.learning_goal?.message}
            {...form.register('learning_goal')}
          />
        </>
      ) : (
        <>
          <TextField
            label={t('settings.years')}
            inputMode="numeric"
            error={errors.years_of_experience?.message}
            {...form.register('years_of_experience')}
          />
          <TextField
            label={t('settings.website')}
            type="url"
            error={errors.website?.message}
            {...form.register('website')}
          />
          <TextField
            label={t('settings.linkedin')}
            type="url"
            error={errors.linkedin?.message}
            {...form.register('linkedin')}
          />
        </>
      )}

      {/* If the list fails to load, saving keeps the tags already chosen */}
      {tags.isError && (
        <p className={styles.muted}>
          {isStudent ? t('settings.interestsError') : t('settings.skillsError')}
        </p>
      )}
      {tags.data && tags.data.length > 0 && (
        <Controller
          control={form.control}
          name="tags"
          render={({ field }) => (
            <TagPicker
              label={isStudent ? t('settings.interests') : t('settings.skills')}
              tags={tags.data}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}

      {errors.root && (
        <p role="alert" className={styles.error}>
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t('common.saving') : t('settings.saveProfile')}
      </Button>
    </form>
  )
}

export default ProfileForm
