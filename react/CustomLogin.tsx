import React, { useCallback, useEffect, useState } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'
import { useCssHandles } from 'vtex.css-handles'

import {
  ACCESS_CODE_RESTART_MESSAGES,
  AuthApiError,
  resendAccessCode,
  SESSION_RESTART_MESSAGES,
  startAuthSession,
  validateCredentials,
  verifyAccessCode,
} from './authApi'
import { getFriendlyErrorMessage } from './errorMessages'

import './CustomLogin.css'

const CSS_HANDLES = [
  'container',
  'card',
  'title',
  'subtitle',
  'form',
  'fieldGroup',
  'label',
  'input',
  'error',
  'success',
  'actions',
  'buttonPrimary',
  'buttonSecondary',
  'buttonLink',
  'spinner',
  'footer',
  'maskedEmail',
] as const

const MAX_RESEND_COUNT = 3
const RESEND_COOLDOWN_SECONDS = 60
const STORAGE_KEY = 'custom-auth-state'

type Step = 'credentials' | 'accessCode'

interface Props {
  redirectUrl?: string
  forgotPasswordUrl?: string
}

interface PersistedState {
  sessionId: string
  email: string
  maskedEmail: string
  step: Step
  resendCount: number
}

function readPersistedState(): PersistedState | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    return JSON.parse(raw) as PersistedState
  } catch {
    return null
  }
}

function writePersistedState(state: PersistedState | null) {
  if (typeof window === 'undefined') {
    return
  }

  if (!state) {
    window.sessionStorage.removeItem(STORAGE_KEY)
    return
  }

  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

const CustomLogin: React.FC<Props> = ({
  redirectUrl = '/account',
  forgotPasswordUrl = '/login',
}) => {
  const { handles } = useCssHandles(CSS_HANDLES)
  const intl = useIntl()

  const persisted = readPersistedState()

  const [step, setStep] = useState<Step>(persisted?.step ?? 'credentials')
  const [sessionId, setSessionId] = useState(persisted?.sessionId ?? '')
  const [email, setEmail] = useState(persisted?.email ?? '')
  const [password, setPassword] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [maskedEmail, setMaskedEmail] = useState(persisted?.maskedEmail ?? '')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resendCount, setResendCount] = useState(persisted?.resendCount ?? 0)
  const [cooldown, setCooldown] = useState(0)

  const resetFlow = useCallback(() => {
    setStep('credentials')
    setSessionId('')
    setPassword('')
    setAccessCode('')
    setMaskedEmail('')
    setError(null)
    setSuccess(null)
    setResendCount(0)
    setCooldown(0)
    writePersistedState(null)
  }, [])

  const handleApiError = useCallback(
    (err: unknown) => {
      const apiMessage =
        err instanceof AuthApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Request failed'

      if (
        SESSION_RESTART_MESSAGES.has(apiMessage) ||
        ACCESS_CODE_RESTART_MESSAGES.has(apiMessage)
      ) {
        resetFlow()
      }

      setError(getFriendlyErrorMessage(apiMessage, intl))
    },
    [intl, resetFlow]
  )

  useEffect(() => {
    if (cooldown <= 0) {
      return
    }

    const timer = window.setInterval(() => {
      setCooldown((current) => (current > 0 ? current - 1 : 0))
    }, 1000)

    return () => window.clearInterval(timer)
  }, [cooldown])

  useEffect(() => {
    if (step === 'accessCode' && sessionId && email) {
      writePersistedState({
        sessionId,
        email,
        maskedEmail,
        step,
        resendCount,
      })
    }
  }, [step, sessionId, email, maskedEmail, resendCount])

  const handleCredentials = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const start = await startAuthSession()
      const result = await validateCredentials(
        start.sessionId,
        email.trim(),
        password
      )

      setSessionId(start.sessionId)
      setMaskedEmail(result.maskedEmail)
      setPassword('')
      setAccessCode('')
      setResendCount(0)
      setSuccess(
        intl.formatMessage(
          { id: 'store/custom-auth-login.success.codeSent' },
          { maskedEmail: result.maskedEmail }
        )
      )
      setStep('accessCode')
    } catch (err) {
      handleApiError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleAccessCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      await verifyAccessCode(sessionId, email.trim(), accessCode.trim())
      writePersistedState(null)

      if (typeof window !== 'undefined') {
        window.location.href = redirectUrl
      }
    } catch (err) {
      handleApiError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (resendCount >= MAX_RESEND_COUNT || cooldown > 0) {
      return
    }

    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      await resendAccessCode(sessionId, email.trim())
      setResendCount((count) => count + 1)
      setCooldown(RESEND_COOLDOWN_SECONDS)
      setSuccess(
        intl.formatMessage({ id: 'store/custom-auth-login.success.codeResent' })
      )
    } catch (err) {
      handleApiError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    resetFlow()
  }

  const resendDisabled =
    loading || resendCount >= MAX_RESEND_COUNT || cooldown > 0

  if (step === 'credentials') {
    return (
      <div className={handles.container}>
        <div className={handles.card}>
          <h1 className={handles.title}>
            <FormattedMessage id="store/custom-auth-login.credentials.title" />
          </h1>
          <p className={handles.subtitle}>
            <FormattedMessage id="store/custom-auth-login.credentials.subtitle" />
          </p>

          <form className={handles.form} onSubmit={handleCredentials} noValidate>
            {error && (
              <p className={handles.error} role="alert">
                {error}
              </p>
            )}

            <div className={handles.fieldGroup}>
              <label className={handles.label} htmlFor="custom-auth-email">
                <FormattedMessage id="store/custom-auth-login.field.email" />
              </label>
              <input
                id="custom-auth-email"
                className={handles.input}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className={handles.fieldGroup}>
              <label className={handles.label} htmlFor="custom-auth-password">
                <FormattedMessage id="store/custom-auth-login.field.password" />
              </label>
              <input
                id="custom-auth-password"
                className={handles.input}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <div className={handles.actions}>
              <button
                type="submit"
                className={handles.buttonPrimary}
                disabled={loading}
              >
                {loading ? (
                  <span className={handles.spinner} aria-hidden="true" />
                ) : (
                  <FormattedMessage id="store/custom-auth-login.action.continue" />
                )}
              </button>
            </div>

            <div className={handles.footer}>
              <a className={handles.buttonLink} href={forgotPasswordUrl}>
                <FormattedMessage id="store/custom-auth-login.action.forgotPassword" />
              </a>
            </div>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className={handles.container}>
      <div className={handles.card}>
        <h1 className={handles.title}>
          <FormattedMessage id="store/custom-auth-login.accessCode.title" />
        </h1>
        <p className={handles.subtitle}>
          <FormattedMessage
            id="store/custom-auth-login.accessCode.subtitle"
            values={{
              maskedEmail: (
                <span className={handles.maskedEmail}>{maskedEmail}</span>
              ),
            }}
          />
        </p>

        <form className={handles.form} onSubmit={handleAccessCode} noValidate>
          {error && (
            <p className={handles.error} role="alert">
              {error}
            </p>
          )}

          {success && (
            <p className={handles.success} role="status">
              {success}
            </p>
          )}

          <div className={handles.fieldGroup}>
            <label className={handles.label} htmlFor="custom-auth-code">
              <FormattedMessage id="store/custom-auth-login.field.accessCode" />
            </label>
            <input
              id="custom-auth-code"
              className={handles.input}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
              required
            />
          </div>

          <div className={handles.actions}>
            <button
              type="submit"
              className={handles.buttonPrimary}
              disabled={loading}
            >
              {loading ? (
                <span className={handles.spinner} aria-hidden="true" />
              ) : (
                <FormattedMessage id="store/custom-auth-login.action.signIn" />
              )}
            </button>

            <button
              type="button"
              className={handles.buttonSecondary}
              onClick={handleResend}
              disabled={resendDisabled}
            >
              {cooldown > 0 ? (
                <FormattedMessage
                  id="store/custom-auth-login.action.resendCooldown"
                  values={{ seconds: cooldown }}
                />
              ) : (
                <FormattedMessage id="store/custom-auth-login.action.resendCode" />
              )}
            </button>

            <button
              type="button"
              className={handles.buttonLink}
              onClick={handleBack}
              disabled={loading}
            >
              <FormattedMessage id="store/custom-auth-login.action.back" />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CustomLogin
