import { z } from 'zod'

// The API treats Sam@x.com and sam@x.com as different people, so always send lowercase
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'))

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'This field is required.')
  .max(150, 'Use 150 characters or fewer.')

const newPassword = z.string().min(8, 'Use at least 8 characters.')

const mismatch = {
  path: ['confirm_password'],
  message: 'Passwords do not match.',
}

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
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
    .regex(/^\d{6}$/, 'Enter the 6-digit code.'),
})

export const newPasswordSchema = z
  .object({ new_password: newPassword, confirm_password: z.string() })
  .refine((data) => data.new_password === data.confirm_password, mismatch)

export const changePasswordSchema = newPasswordSchema.and(
  z.object({ old_password: z.string().min(1, 'Enter your current password.') }),
)

export const deactivateSchema = loginSchema.pick({ password: true })
