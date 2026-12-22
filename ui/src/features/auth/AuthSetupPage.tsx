import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError } from '@/core/api/httpClient'
import { useAuth } from '@/core/auth/AuthProvider'
import { useUiShellStore } from '@/core/stores/useUiShellStore'
import { PillButton } from '@/design-system/primitives/PillButton'
import { ToastStack } from '@/design-system/primitives/ToastStack'
import { cn } from '@/design-system/utils/cn'
import { HuddleCharacterStage } from '@/features/auth/HuddleCharacterStage'
import { PasswordStrengthMeter } from '@/features/auth/PasswordStrengthMeter'
import {
  forceResetSchema,
  isAllowedCorporateEmail,
  signUpSchema,
  type ForceResetFormValues,
  type SignUpFormValues,
} from '@/features/auth/authSchemas'

export type AuthSetupMode = 'signup' | 'force-reset'

export function AuthSetupPage({ initialMode }: { initialMode?: AuthSetupMode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { signUp, changePassword } = useAuth()
  const theme = useUiShellStore((s) => s.theme)
  const toggleTheme = useUiShellStore((s) => s.toggleTheme)
  const pushToast = useUiShellStore((s) => s.pushToast)
  const prefersReducedMotion = useReducedMotion()

  const derivedMode: AuthSetupMode =
    initialMode ?? (location.pathname === '/force-reset' ? 'force-reset' : 'signup')

  const [mode, setMode] = useState<AuthSetupMode>(derivedMode)
  const [isEmailFocused, setIsEmailFocused] = useState(false)
  const [passwordFocusedCount, setPasswordFocusedCount] = useState(0)
  const [showSignupPw, setShowSignupPw] = useState(false)
  const [showResetCurrentPw, setShowResetCurrentPw] = useState(false)
  const [showResetNewPw, setShowResetNewPw] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [shakeKey, setShakeKey] = useState(0)
  const [isSuccess, setIsSuccess] = useState(false)

  useEffect(() => {
    setMode(derivedMode)
    setServerError(null)
  }, [derivedMode])

  const signUpForm = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const forceResetForm = useForm<ForceResetFormValues>({
    resolver: zodResolver(forceResetSchema),
    mode: 'onBlur',
    defaultValues: {
      currentTempPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  })

  const signupEmailValue = signUpForm.watch('email')
  const signupPwValue = signUpForm.watch('password')
  const signupConfirmValue = signUpForm.watch('confirmPassword')
  const resetCurrentValue = forceResetForm.watch('currentTempPassword')
  const resetNewValue = forceResetForm.watch('newPassword')
  const resetConfirmValue = forceResetForm.watch('confirmNewPassword')

  const isEmailDomainVerified =
    isAllowedCorporateEmail(signupEmailValue) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmailValue.trim())

  const isPasswordActive =
    passwordFocusedCount > 0 ||
    (mode === 'signup'
      ? signupPwValue.length > 0 || signupConfirmValue.length > 0
      : resetCurrentValue.length > 0 || resetNewValue.length > 0 || resetConfirmValue.length > 0)

  const isPeeking =
    mode === 'signup' ? showSignupPw : showResetCurrentPw || showResetNewPw

  const switchMode = (nextMode: AuthSetupMode) => {
    setMode(nextMode)
    setServerError(null)
    void navigate(nextMode === 'force-reset' ? '/force-reset' : '/signup', {
      replace: true,
    })
  }

  const handleSignUpSubmit = async (values: SignUpFormValues) => {
    setServerError(null)
    try {
      await signUp(values.fullName, values.email, values.password)
      setIsSuccess(true)
      pushToast({
        tone: 'success',
        title: 'Account created as Read-Only Viewer',
        description:
          'You have 0 assigned projects until an Admin assigns your Project & Environment scope.',
      })
      window.setTimeout(
        () => {
          void navigate('/', { replace: true })
        },
        prefersReducedMotion ? 0 : 320,
      )
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to create workspace account. Please verify your details.'
      setServerError(message)
      setShakeKey((k) => k + 1)
      pushToast({ tone: 'error', title: 'Sign-up failed', description: message })
    }
  }

  const handleForceResetSubmit = async (values: ForceResetFormValues) => {
    setServerError(null)
    try {
      await changePassword(values.currentTempPassword, values.newPassword)
      setIsSuccess(true)
      pushToast({
        tone: 'success',
        title: 'Permanent password saved',
        description: 'Entering your ContentDesk CMS workspace.',
      })
      window.setTimeout(
        () => {
          void navigate('/', { replace: true })
        },
        prefersReducedMotion ? 0 : 320,
      )
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to update password. Please check your temporary password.'
      setServerError(message)
      setShakeKey((k) => k + 1)
      pushToast({ tone: 'error', title: 'Password update failed', description: message })
    }
  }

  const emailField = signUpForm.register('email')
  const signupPwField = signUpForm.register('password')
  const signupConfirmField = signUpForm.register('confirmPassword')
  const resetCurrentField = forceResetForm.register('currentTempPassword')
  const resetNewField = forceResetForm.register('newPassword')
  const resetConfirmField = forceResetForm.register('confirmNewPassword')

  const onPwFocus = () => setPasswordFocusedCount((c) => c + 1)
  const onPwBlur = () => setPasswordFocusedCount((c) => Math.max(0, c - 1))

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

      {/* Centered 50/50 Split Card (940px x 580px, 24px radius) */}
      <div className="relative w-full max-w-[940px]">
        <motion.section
          aria-label="ContentDesk CMS Account Setup"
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
          <div className="theme-transition flex flex-col justify-between gap-5 bg-login-stage-bg px-6 pt-6 pb-5 md:p-8">
            {/* Floating 16px Rounded Info Card */}
            <aside className="theme-transition rounded-[16px] border border-border-subtle bg-surface p-4 shadow-[var(--shadow-floating)]">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-kpi-sky-bg text-kpi-sky-text">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-[14px] font-semibold text-text-primary">
                    Zero-Risk Default Access
                  </h2>
                  <p className="text-[13px] leading-[1.45] text-text-secondary">
                    New @in.abb.com accounts start as Read-Only Viewer with zero project visibility
                    until an Admin assigns your Project &amp; Environment scope.
                  </p>
                </div>
              </div>
            </aside>

            <HuddleCharacterStage
              isEmailFocused={isEmailFocused}
              isPasswordActive={isPasswordActive}
              isPeeking={isPeeking}
              shakeKey={shakeKey}
              isSuccess={isSuccess}
              showCaption={false}
              warmSmile
            />
          </div>

          {/* RIGHT FORM PANEL (52%) */}
          <div className="theme-transition flex flex-col justify-between gap-4 bg-surface p-[28px] md:p-[40px]">
            {/* Top Segmented Mode Switcher Pill */}
            <div className="flex justify-center">
              <div
                role="tablist"
                aria-label="Registration flow mode"
                className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-subtle p-1"
              >
                {(
                  [
                    { id: 'signup', label: 'Sign Up' },
                    { id: 'force-reset', label: 'Force Password Change' },
                  ] as const
                ).map((tab) => {
                  const active = mode === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => switchMode(tab.id)}
                      className={cn(
                        'relative cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none',
                        active
                          ? 'text-chip-active-text'
                          : 'text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-setup-mode-pill"
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-full bg-chip-active-bg"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Inline Server Error Banner */}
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

            {/* Animated Mode Panels */}
            <AnimatePresence mode="wait" initial={false}>
              {mode === 'signup' ? (
                <motion.div
                  key="panel-signup"
                  role="tabpanel"
                  aria-label="Sign Up"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: 12 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-1 flex-col justify-between gap-4"
                >
                  <header className="flex flex-col items-center gap-2.5 text-center">
                    <div className="inline-flex items-center justify-center gap-2.5">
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
                      <h1 className="text-[24px] leading-[1.25] font-bold tracking-[-0.02em] text-text-primary">
                        Create workspace account
                      </h1>
                      <p className="max-w-[380px] text-[13px] leading-[1.45] text-text-secondary">
                        Use your @in.abb.com email with a dedicated workspace password (separate
                        from your corporate login).
                      </p>
                    </div>
                  </header>

                  <form
                    onSubmit={signUpForm.handleSubmit(handleSignUpSubmit)}
                    noValidate
                    className="flex flex-col gap-3"
                  >
                    {/* Full Name */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="signup-fullname"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Full Name
                      </label>
                      <input
                        id="signup-fullname"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g., Fyodor Dostoevsky"
                        aria-invalid={Boolean(signUpForm.formState.errors.fullName)}
                        {...signUpForm.register('fullName')}
                        className={cn(
                          'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle px-3 text-[14px] text-text-primary placeholder:text-text-muted',
                          'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                          signUpForm.formState.errors.fullName
                            ? 'border-error focus:border-error focus:ring-error/20'
                            : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                        )}
                      />
                      {signUpForm.formState.errors.fullName && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {signUpForm.formState.errors.fullName.message}
                        </p>
                      )}
                    </div>

                    {/* Company Email + Live @in.abb.com Verified Mint Badge */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="signup-email"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Company Email
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="signup-email"
                          type="email"
                          autoComplete="email"
                          placeholder="name@in.abb.com"
                          aria-invalid={Boolean(signUpForm.formState.errors.email)}
                          {...emailField}
                          onFocus={() => setIsEmailFocused(true)}
                          onBlur={(e) => {
                            setIsEmailFocused(false)
                            void emailField.onBlur(e)
                          }}
                          className={cn(
                            'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle pl-3 text-[14px] text-text-primary placeholder:text-text-muted',
                            isEmailDomainVerified ? 'pr-40' : 'pr-3',
                            'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                            signUpForm.formState.errors.email
                              ? 'border-error focus:border-error focus:ring-error/20'
                              : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                          )}
                        />
                        <AnimatePresence>
                          {isEmailDomainVerified && (
                            <motion.span
                              data-testid="email-verified-badge"
                              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85 }}
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                              className="pointer-events-none absolute right-2 inline-flex h-7 items-center gap-1 rounded-full bg-kpi-mint-bg px-2.5 text-[11px] font-semibold text-kpi-mint-text"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                              <span>@in.abb.com verified</span>
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>
                      {signUpForm.formState.errors.email && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {signUpForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    {/* Create Workspace Password + 4-Segment Strength Meter */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="signup-password"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Create Workspace Password
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="signup-password"
                          type={showSignupPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Minimum 12 characters"
                          aria-invalid={Boolean(signUpForm.formState.errors.password)}
                          {...signupPwField}
                          onFocus={onPwFocus}
                          onBlur={(e) => {
                            onPwBlur()
                            void signupPwField.onBlur(e)
                          }}
                          className={cn(
                            'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle pr-11 pl-3 text-[14px] text-text-primary placeholder:text-text-muted',
                            'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                            signUpForm.formState.errors.password
                              ? 'border-error focus:border-error focus:ring-error/20'
                              : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPw((p) => !p)}
                          aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                          aria-pressed={showSignupPw}
                          className="absolute right-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                        >
                          {showSignupPw ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <PasswordStrengthMeter password={signupPwValue} />
                      {signUpForm.formState.errors.password && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {signUpForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>

                    {/* Confirm Password */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="signup-confirm-password"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="signup-confirm-password"
                        type={showSignupPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter workspace password"
                        aria-invalid={Boolean(signUpForm.formState.errors.confirmPassword)}
                        {...signupConfirmField}
                        onFocus={onPwFocus}
                        onBlur={(e) => {
                          onPwBlur()
                          void signupConfirmField.onBlur(e)
                        }}
                        className={cn(
                          'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle px-3 text-[14px] text-text-primary placeholder:text-text-muted',
                          'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                          signUpForm.formState.errors.confirmPassword
                            ? 'border-error focus:border-error focus:ring-error/20'
                            : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                        )}
                      />
                      {signUpForm.formState.errors.confirmPassword && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {signUpForm.formState.errors.confirmPassword.message}
                        </p>
                      )}
                    </div>

                    <PillButton
                      type="submit"
                      size="lg"
                      loading={signUpForm.formState.isSubmitting}
                      className="mt-1 h-[44px] w-full"
                    >
                      {signUpForm.formState.isSubmitting ? 'Creating Account...' : 'Create Account'}
                    </PillButton>
                  </form>

                  <footer className="flex justify-center border-t border-border-subtle pt-3">
                    <p className="text-[13px] text-text-secondary">
                      Already have an account?{' '}
                      <Link
                        to="/signin"
                        className="font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                      >
                        Sign in
                      </Link>
                    </p>
                  </footer>
                </motion.div>
              ) : (
                <motion.div
                  key="panel-force-reset"
                  role="tabpanel"
                  aria-label="Force Password Change"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-1 flex-col justify-between gap-4"
                >
                  <header className="flex flex-col items-center gap-2.5 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-brand-soft text-brand-soft-text">
                      <KeyRound className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <h1 className="text-[24px] leading-[1.25] font-bold tracking-[-0.02em] text-text-primary">
                      Set your permanent password
                    </h1>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-cream-bg px-3 py-1 text-[12px] font-semibold text-kpi-cream-text">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Temporary password expires after this step</span>
                    </span>
                  </header>

                  <form
                    onSubmit={forceResetForm.handleSubmit(handleForceResetSubmit)}
                    noValidate
                    className="flex flex-col gap-3.5"
                  >
                    {/* Current Temp Password */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="reset-current-password"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Current Temp Password
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="reset-current-password"
                          type={showResetCurrentPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter temporary password"
                          aria-invalid={Boolean(
                            forceResetForm.formState.errors.currentTempPassword,
                          )}
                          {...resetCurrentField}
                          onFocus={onPwFocus}
                          onBlur={(e) => {
                            onPwBlur()
                            void resetCurrentField.onBlur(e)
                          }}
                          className={cn(
                            'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle pr-11 pl-3 text-[14px] text-text-primary placeholder:text-text-muted',
                            'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                            forceResetForm.formState.errors.currentTempPassword
                              ? 'border-error focus:border-error focus:ring-error/20'
                              : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetCurrentPw((p) => !p)}
                          aria-label={
                            showResetCurrentPw
                              ? 'Hide current temporary password'
                              : 'Show current temporary password'
                          }
                          aria-pressed={showResetCurrentPw}
                          className="absolute right-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                        >
                          {showResetCurrentPw ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {forceResetForm.formState.errors.currentTempPassword && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {forceResetForm.formState.errors.currentTempPassword.message}
                        </p>
                      )}
                    </div>

                    {/* New Password + 4-Segment Strength Meter + Live Requirement Checkmarks */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="reset-new-password"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        New Password
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="reset-new-password"
                          type={showResetNewPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Minimum 12 characters"
                          aria-invalid={Boolean(forceResetForm.formState.errors.newPassword)}
                          {...resetNewField}
                          onFocus={onPwFocus}
                          onBlur={(e) => {
                            onPwBlur()
                            void resetNewField.onBlur(e)
                          }}
                          className={cn(
                            'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle pr-11 pl-3 text-[14px] text-text-primary placeholder:text-text-muted',
                            'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                            forceResetForm.formState.errors.newPassword
                              ? 'border-error focus:border-error focus:ring-error/20'
                              : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetNewPw((p) => !p)}
                          aria-label={showResetNewPw ? 'Hide new password' : 'Show new password'}
                          aria-pressed={showResetNewPw}
                          className="absolute right-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                        >
                          {showResetNewPw ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <PasswordStrengthMeter password={resetNewValue} showChecklist />
                      {forceResetForm.formState.errors.newPassword && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {forceResetForm.formState.errors.newPassword.message}
                        </p>
                      )}
                    </div>

                    {/* Confirm New Password */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="reset-confirm-password"
                        className="text-[13px] font-semibold text-text-primary"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="reset-confirm-password"
                        type={showResetNewPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        aria-invalid={Boolean(
                          forceResetForm.formState.errors.confirmNewPassword,
                        )}
                        {...resetConfirmField}
                        onFocus={onPwFocus}
                        onBlur={(e) => {
                          onPwBlur()
                          void resetConfirmField.onBlur(e)
                        }}
                        className={cn(
                          'theme-transition h-[44px] w-full rounded-[12px] border bg-surface-subtle px-3 text-[14px] text-text-primary placeholder:text-text-muted',
                          'focus:bg-surface-elevated focus:ring-2 focus:outline-none',
                          forceResetForm.formState.errors.confirmNewPassword
                            ? 'border-error focus:border-error focus:ring-error/20'
                            : 'border-border-subtle focus:border-primary focus:ring-primary/20',
                        )}
                      />
                      {forceResetForm.formState.errors.confirmNewPassword && (
                        <p role="alert" className="text-[12px] font-medium text-brand-soft-text">
                          {forceResetForm.formState.errors.confirmNewPassword.message}
                        </p>
                      )}
                    </div>

                    <PillButton
                      type="submit"
                      size="lg"
                      loading={forceResetForm.formState.isSubmitting}
                      className="mt-1 h-[44px] w-full"
                    >
                      {forceResetForm.formState.isSubmitting
                        ? 'Saving Password...'
                        : 'Save & Enter Workspace'}
                    </PillButton>
                  </form>

                  <footer className="flex justify-center border-t border-border-subtle pt-3">
                    <p className="text-[13px] text-text-secondary">
                      Back to{' '}
                      <Link
                        to="/signin"
                        className="font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                      >
                        Sign in
                      </Link>
                    </p>
                  </footer>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>

      <ToastStack />
    </div>
  )
}
