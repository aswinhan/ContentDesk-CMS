import { z } from 'zod'

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Company email is required.')
    .email('Enter a valid corporate email address.')
    .refine((val) => val.toLowerCase().endsWith('@in.abb.com'), {
      message: 'Only @in.abb.com corporate accounts are permitted.',
    }),
  password: z.string().min(1, 'Workspace password is required.'),
  rememberMe: z.boolean(),
})

export type SignInFormValues = z.infer<typeof signInSchema>

export const ALLOWED_EMAIL_DOMAINS = ['@in.abb.com'] as const

export function isAllowedCorporateEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase()
  const atIndex = normalized.indexOf('@')
  if (atIndex <= 0) return false
  return ALLOWED_EMAIL_DOMAINS.some((domain) => normalized.endsWith(domain))
}

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z
      .string()
      .trim()
      .min(1, 'Company email is required.')
      .email('Enter a valid corporate email address.')
      .refine((val) => isAllowedCorporateEmail(val), {
        message: 'Only @in.abb.com corporate accounts are permitted.',
      }),
    password: z
      .string()
      .min(12, 'Password must be at least 12 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export type SignUpFormValues = z.infer<typeof signUpSchema>

export const forceResetSchema = z
  .object({
    currentTempPassword: z.string().min(1, 'Current temporary password is required.'),
    newPassword: z
      .string()
      .min(12, 'Password must be at least 12 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
    confirmNewPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  })

export type ForceResetFormValues = z.infer<typeof forceResetSchema>

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4
  label: 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong'
  checks: {
    minLength: boolean
    upperAndLower: boolean
    number: boolean
    special: boolean
  }
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 12,
    upperAndLower: /[A-Z]/.test(password) && /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
  if (!password) {
    return { score: 0, label: 'Empty', checks }
  }
  const met = Object.values(checks).filter(Boolean).length
  if (met <= 1) return { score: 1, label: 'Weak', checks }
  if (met === 2) return { score: 2, label: 'Fair', checks }
  if (met === 3) return { score: 3, label: 'Good', checks }
  return { score: 4, label: 'Strong', checks }
}

export interface MockTestAccount {
  label: string
  role: string
  email: string
  note?: string
}

export const MOCK_TEST_ACCOUNTS: MockTestAccount[] = [
  { label: 'Admin', role: 'Admin', email: 'aswin.rajan@in.abb.com' },
  { label: 'Reviewer', role: 'Reviewer', email: 'fyodor.dostoevsky@in.abb.com' },
  { label: 'Dev', role: 'Developer', email: 'john.doe@in.abb.com' },
  {
    label: 'Reset Req',
    role: 'MustChangePassword',
    email: 'william.shakespeare@in.abb.com',
    note: 'Redirects to /force-reset',
  },
  { label: 'Viewer', role: 'Viewer', email: 'linus.torvalds@in.abb.com' },
]
