import { z } from 'zod'
import { say } from '../../i18n'

// The API treats Sam@x.com and sam@x.com as different people, so always send lowercase
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(say('validation.email')))

export const nameSchema = z
  .string()
  .trim()
  .min(1, say('validation.required'))
  .max(150, say('validation.maxLength', { max: 150 }))

const newPassword = z.string().min(8, say('validation.passwordLength'))

const mismatch = {
  path: ['confirm_password'],
  ...say('validation.passwordMismatch'),
}

export const loginSchema = z.object({
  email,
  password: z.string().min(1, say('validation.enterPassword')),
})

export const registerSchema = z
  .object({
    role: z.enum(['student', 'teacher']),
    first_name: nameSchema,
    last_name: nameSchema,
    email,
    password: newPassword,
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, mismatch)

export const emailSchema = z.object({ email })

export const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, say('validation.code')),
})

export const newPasswordSchema = z
  .object({ new_password: newPassword, confirm_password: z.string() })
  .refine((data) => data.new_password === data.confirm_password, mismatch)

export const changePasswordSchema = newPasswordSchema.and(
  z.object({ old_password: z.string().min(1, say('validation.enterCurrentPassword')) }),
)

export const deactivateSchema = loginSchema.pick({ password: true })
