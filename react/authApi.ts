const AUTH_API = {
  start: '/_v/custom-auth/start',
  validateCredentials: '/_v/custom-auth/validate-credentials',
  verifyCode: '/_v/custom-auth/verify-code',
  resendCode: '/_v/custom-auth/resend-code',
} as const

interface ApiErrorPayload {
  message?: string
}

export class AuthApiError extends Error {
  public readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
  }
}

async function postJson<T>(
  url: string,
  body: unknown,
  withCredentials = false
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    credentials: withCredentials ? 'include' : 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  })

  const payload = (await response.json()) as T & ApiErrorPayload

  if (!response.ok) {
    throw new AuthApiError(payload?.message ?? 'Request failed', response.status)
  }

  return payload as T
}

export function getFingerprint(): string {
  if (typeof window === 'undefined') {
    return 'server-side'
  }

  const key = 'custom-auth-fingerprint'
  const existing = window.localStorage.getItem(key)

  if (existing) {
    return existing
  }

  const fingerprint = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  window.localStorage.setItem(key, fingerprint)

  return fingerprint
}

export async function startAuthSession() {
  return postJson<{ sessionId: string; expiresInSeconds: number }>(
    AUTH_API.start,
    { fingerprint: getFingerprint() }
  )
}

export async function validateCredentials(
  sessionId: string,
  email: string,
  password: string
) {
  return postJson<{ status: string; message: string; maskedEmail: string }>(
    AUTH_API.validateCredentials,
    { sessionId, email, password }
  )
}

export async function verifyAccessCode(
  sessionId: string,
  email: string,
  accessCode: string
) {
  return postJson<{ status: string; userId: string; expiresIn: number }>(
    AUTH_API.verifyCode,
    { sessionId, email, accessCode },
    true
  )
}

export async function resendAccessCode(sessionId: string, email: string) {
  return postJson<{ status: string; message: string }>(AUTH_API.resendCode, {
    sessionId,
    email,
  })
}

export const SESSION_RESTART_MESSAGES = new Set([
  'Session expired or not found',
  'Too many failed attempts. Start again.',
  'Maximum resend limit reached',
])

export const ACCESS_CODE_RESTART_MESSAGES = new Set([
  'Complete password validation before entering the access code',
])
