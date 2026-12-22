import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import * as Popover from '@radix-ui/react-popover'
import {
  AlertCircle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FlaskConical,
  Layers,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { cn } from '@/design-system/utils/cn'
import { HuddleCharacterStage } from '@/features/auth/HuddleCharacterStage'
import {
  MOCK_TEST_ACCOUNTS,
  signInSchema,
  type SignInFormValues,
} from '@/features/auth/authSchemas'

const SHOW_MOCK_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_USE_MOCKS === 'true'

export function SignInPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const theme = useUiShellStore((s) => s.theme)
  const toggleTheme = useUiShellStore((s) => s.toggleTheme)
  const pushToast = useUiShellStore((s) => s.pushToast)
  const prefersReducedMotion = useReducedMotion()

  const [isEmailFocused, setIsEmailFocused] = useState(false)
  const [isPasswordFocused, setIsPasswordFocused] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [resetPopoverOpen, setResetPopoverOpen] = useState(false)
  const [mocksOpen, setMocksOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [shakeKey, setShakeKey] = useState(0)
  const [isSuccess, setIsSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    mode: 'onBlur',
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  })

  const passwordValue = watch('password')
  const rememberMeValue = watch('rememberMe')
  const isPasswordActive = isPasswordFocused || passwordValue.length > 0

  const emailField = register('email')
  const passwordField = register('password')

  const onSubmit = async (values: SignInFormValues) => {
    setServerError(null)
    try {
      const authedUser = await signIn(values.email, values.password, values.rememberMe)
      setIsSuccess(true)
      const targetRoute = authedUser.mustChangePassword ? '/force-reset' : '/'
      window.setTimeout(
        () => {
          void navigate(targetRoute, { replace: true })
        },
        prefersReducedMotion ? 0 : 340,
      )
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in. Please verify your @in.abb.com credentials.'
      setServerError(message)
      setShakeKey((k) => k + 1)
      pushToast({
        tone: 'error',
        title: 'Authentication failed',
        description: message,
      })
    }
  }

  const applyMockAccount = (email: string) => {
    setValue('email', email, { shouldValidate: true, shouldDirty: true })
    setValue('password', 'ABB@ContentDesk2026', { shouldValidate: true, shouldDirty: true })
    clearErrors()
    setServerError(null)
    setMocksOpen(false)
  }

  return (
    <div className="theme-transition relative flex min-h-screen w-full flex-col items-center justify-center bg-canvas p-4 text-text-primary md:p-6">
      {/* Top-Right Floating 40px Light/Dark Mode Toggle */}
      <div className="fixed top-4 right-4 z-20 md:top-6 md:right-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Soft Dark Mode'}
          className="theme-transition inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface text-text-primary shadow-[var(--shadow-floating)] hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
        >
          <AnimatePresence mode="wait" initial={false}>
            {theme === 'dark' ? (
              <motion.span
                key="sun"
                initial={prefersReducedMotion ? false : { rotate: -60, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { rotate: 60, opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex"
              >
                <Sun className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </motion.span>
            ) : (
              <motion.span
                key="moon"
                initial={prefersReducedMotion ? false : { rotate: 60, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { rotate: -60, opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex"
              >
                <Moon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Centered 50/50 Split Card */}
      <div className="relative w-full max-w-[940px]">
        <motion.section
          aria-label="ContentDesk CMS Sign In"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={
            shakeKey > 0 && !prefersReducedMotion
              ? { opacity: 1, y: 0, x: [0, -7, 7, -5, 5, -2, 0] }
              : { opacity: 1, y: 0, x: 0 }
          }
          transition={{ duration: shakeKey > 0 ? 0.38 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="theme-transition grid w-full grid-cols-1 overflow-hidden rounded-[24px] border border-border-subtle bg-surface shadow-[var(--shadow-modal)] md:min-h-[580px] md:grid-cols-[48%_52%]"
        >
          {/* LEFT VISUAL STAGE (48%) */}
          <div className="theme-transition flex flex-col justify-between bg-login-stage-bg px-6 pt-5 pb-5 md:p-8">
            <div className="hidden flex-1 md:block md:min-h-[48px]" />
            <HuddleCharacterStage
              isEmailFocused={isEmailFocused}
              isPasswordActive={isPasswordActive}
              isPeeking={showPassword}
              shakeKey={shakeKey}
              isSuccess={isSuccess}
            />
          </div>

          {/* RIGHT FORM PANEL (52%) */}
          <div className="theme-transition flex flex-col justify-between gap-5 bg-surface p-[28px] md:p-[44px]">
            {/* Top Centered Brand Badge + Heading */}
            <header className="flex flex-col items-center gap-4 text-center">
              <div className="inline-flex items-center justify-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-primary text-on-primary shadow-[var(--shadow-cta-glow)]"
                  aria-hidden="true"
                >
                  <Layers className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <span className="text-[18px] font-bold tracking-[-0.015em] text-text-primary">
                  ContentDesk CMS
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h1 className="text-[26px] leading-[1.25] font-bold tracking-[-0.02em] text-text-primary">
                  Welcome back
                </h1>
                <p className="text-[13px] leading-[1.45] text-text-secondary">
                  Sign in with your @in.abb.com workspace account.
                </p>
              </div>
            </header>

            {/* Inline 401 / Auth Error Banner */}
            <AnimatePresence>
              {serverError && (
                <motion.div
                  role="alert"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-start gap-2.5 rounded-[12px] border border-primary/25 bg-brand-soft px-3.5 py-2.5 text-[13px] text-brand-soft-text"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{serverError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* React Hook Form */}
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
              {/* Company Email */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="signin-email"
                  className="text-[13px] font-semibold tracking-[0.005em] text-text-primary"
                >
                  Company Email
                </label>
                <input
                  id="signin-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@in.abb.com"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'signin-email-error' : undefined}
                  {...emailField}
                  onFocus={() => setIsEmailFocused(true)}
                  onBlur={(e) => {
                    setIsEmailFocused(false)
                    void emailField.onBlur(e)
                  }}
                  className={cn(
                    'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle px-3 text-[14px] text-text-primary placeholder:text-text-muted',
                    'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                    errors.email
                      ? 'border-error focus:border-error focus:ring-error/20'
                      : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                  )}
                />
                {errors.email && (
                  <p
                    id="signin-email-error"
                    role="alert"
                    className="text-[12px] font-medium text-brand-soft-text"
                  >
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Workspace Password */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="signin-password"
                  className="text-[13px] font-semibold tracking-[0.005em] text-text-primary"
                >
                  Workspace Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'signin-password-error' : undefined}
                    {...passwordField}
                    onFocus={() => setIsPasswordFocused(true)}
                    onBlur={(e) => {
                      setIsPasswordFocused(false)
                      void passwordField.onBlur(e)
                    }}
                    className={cn(
                      'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle pr-11 pl-3 text-[14px] text-text-primary placeholder:text-text-muted',
                      'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                      errors.password
                        ? 'border-error focus:border-error focus:ring-error/20'
                        : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {showPassword ? (
                        <motion.span
                          key="eye-off"
                          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75 }}
                          transition={{ duration: 0.14 }}
                          className="inline-flex"
                        >
                          <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="eye"
                          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75 }}
                          transition={{ duration: 0.14 }}
                          className="inline-flex"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                </div>
                {errors.password && (
                  <p
                    id="signin-password-error"
                    role="alert"
                    className="text-[12px] font-medium text-brand-soft-text"
                  >
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Options Row: Keep me signed in + Forgot password Popover */}
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMeValue}
                    onChange={(e) => setValue('rememberMe', e.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'theme-transition inline-flex h-4 w-4 items-center justify-center rounded-[5px] border',
                      rememberMeValue
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-border-strong bg-surface-subtle text-transparent',
                    )}
                  >
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span className="text-[13px] text-text-secondary">
                    Keep me signed in for 30 days
                  </span>
                </label>

                <Popover.Root open={resetPopoverOpen} onOpenChange={setResetPopoverOpen}>
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      className="cursor-pointer rounded-[8px] px-1 py-0.5 text-[13px] font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                    >
                      Forgot password?
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      side="bottom"
                      align="end"
                      sideOffset={10}
                      collisionPadding={16}
                      className="z-50 w-[min(340px,calc(100vw-32px))] rounded-[20px] border border-border-subtle bg-surface-elevated p-5 shadow-[var(--shadow-floating)] focus:outline-none"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand-soft-text">
                          <ShieldAlert className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div className="flex flex-1 flex-col gap-1.5">
                          <h2 className="text-[14px] font-semibold text-text-primary">
                            Admin-Assisted Password Reset
                          </h2>
                          <p className="text-[13px] leading-[1.45] text-text-secondary">
                            Self-service email reset is disabled. Contact a Workspace Admin to
                            generate a one-time temporary password.
                          </p>
                          <div className="flex justify-end pt-1">
                            <PillButton
                              size="sm"
                              onClick={() => setResetPopoverOpen(false)}
                            >
                              Got it
                            </PillButton>
                          </div>
                        </div>
                      </div>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>

              {/* Primary Full-Pill CTA (Zero External SSO) */}
              <PillButton
                type="submit"
                size="lg"
                loading={isSubmitting}
                className="mt-1 h-[44px] w-full"
              >
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </PillButton>
            </form>

            {/* Footer (Strictly Internal Database Auth) */}
            <footer className="flex flex-col items-center gap-1.5 border-t border-border-subtle pt-3.5 text-center">
              <p className="text-[13px] text-text-secondary">
                Need an internal account?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                >
                  Sign up
                </Link>
              </p>
              <span className="text-[11px] font-semibold tracking-[0.04em] text-text-muted">
                Internal Database Auth • @in.abb.com Only
              </span>
            </footer>
          </div>
        </motion.section>

        {/* Dev-Only Collapsible Mock Test Accounts (MSW) Pill */}
        {SHOW_MOCK_ACCOUNTS && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setMocksOpen((o) => !o)}
              aria-expanded={mocksOpen}
              className="theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3.5 py-1.5 text-[12px] font-semibold text-text-secondary shadow-[var(--shadow-resting)] hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              <FlaskConical className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <span>Mock Test Accounts (MSW)</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-150',
                  mocksOpen && 'rotate-180',
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {mocksOpen && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full max-w-[680px] rounded-[16px] border border-border-subtle bg-surface-elevated p-3 shadow-[var(--shadow-floating)]"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-text-muted">
                    <span>Click any persona to fill credentials</span>
                    <span className="font-mono text-text-secondary">
                      Password: ABB@ContentDesk2026
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOCK_TEST_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => applyMockAccount(acc.email)}
                        className="theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1 text-[12px] text-text-primary hover:border-primary/40 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
                      >
                        <span className="font-semibold">{acc.label}</span>
                        <span className="font-mono text-[11px] text-text-secondary">
                          {acc.email}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <ToastStack />
    </div>
  )
}
