import { defineMessages, IntlShape } from 'react-intl'

const messages = defineMessages({
  invalidCredentials: {
    id: 'store/custom-auth-login.error.invalidCredentials',
  },
  invalidAccessCode: {
    id: 'store/custom-auth-login.error.invalidAccessCode',
  },
  sessionExpired: {
    id: 'store/custom-auth-login.error.sessionExpired',
  },
  tooManyAttempts: {
    id: 'store/custom-auth-login.error.tooManyAttempts',
  },
  maxResendLimit: {
    id: 'store/custom-auth-login.error.maxResendLimit',
  },
  completePasswordFirst: {
    id: 'store/custom-auth-login.error.completePasswordFirst',
  },
  invalidEmail: {
    id: 'store/custom-auth-login.error.invalidEmail',
  },
  missingFields: {
    id: 'store/custom-auth-login.error.missingFields',
  },
  generic: {
    id: 'store/custom-auth-login.error.generic',
  },
})

const ERROR_MESSAGES: Record<string, keyof typeof messages> = {
  'Invalid email or password': 'invalidCredentials',
  'Invalid or expired access code': 'invalidAccessCode',
  'Session expired or not found': 'sessionExpired',
  'Too many failed attempts. Start again.': 'tooManyAttempts',
  'Maximum resend limit reached': 'maxResendLimit',
  'Complete password validation before entering the access code':
    'completePasswordFirst',
  'Invalid email address': 'invalidEmail',
  'sessionId, email, and password are required': 'missingFields',
}

export function getFriendlyErrorMessage(
  apiMessage: string,
  intl: IntlShape
): string {
  const messageKey = ERROR_MESSAGES[apiMessage]

  if (messageKey) {
    return intl.formatMessage(messages[messageKey])
  }

  return apiMessage || intl.formatMessage(messages.generic)
}
