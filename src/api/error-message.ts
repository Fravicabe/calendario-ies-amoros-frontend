import type { TFunction } from 'i18next';
import { ApiError } from './client';

// Códigos estables del backend que la interfaz explica con sus propias palabras (y en los
// tres idiomas). Cualquier otro error se muestra con un mensaje genérico.
const KNOWN_CODES = [
  'INVALID_CREDENTIALS',
  'TOO_MANY_ATTEMPTS',
  'TOO_MANY_REQUESTS',
  'INVALID_INVITATION',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'PASSWORD_PWNED',
  'WRONG_CURRENT_PASSWORD',
  'NETWORK_ERROR',
  'FORBIDDEN',
  'COURSE_EXISTS',
  'INVALID_TEACHER',
  'INCONSISTENT_LIMITS',
  'SETTINGS_CHANGED',
  'NOTHING_TO_UNDO',
  'EMAIL_IN_USE',
  'TOO_MANY_INVITATIONS',
  'NOT_INVITED',
  'INVALID_COURSE',
  'COURSE_ARCHIVED',
  'VALIDATION_ERROR',
  'NOT_ENROLLED',
  'INVALID_SUBJECT',
  'OUT_OF_ACADEMIC_YEAR',
  'ENTRY_TOO_LONG',
  'OUT_OF_RANGE',
  'OFFICIAL_DAY',
  'DAY_NOT_FOUND',
  'OFFICIAL_CALENDAR_NOT_FOUND',
  'SCHOOL_CALENDAR_NOT_FOUND',
  'INVALID_SETUP_SECRET',
  'SETUP_DONE',
  'SETUP_DISABLED',
  'LAST_ADMIN',
  'TWO_FACTOR_REQUIRED',
  'INVALID_CODE',
  'TWO_FACTOR_ENABLED',
  'TWO_FACTOR_NOT_PENDING',
  'TWO_FACTOR_DISABLED',
  'INVALID_IMAGE',
  'PHOTO_LIMIT',
  'PAYLOAD_TOO_LARGE',
  'PROPOSAL_LIMIT',
  'INVALID_STATUS',
  'OWN_ITEM',
  'INVALID_DONOR',
  'DAILY_PROPOSAL_LIMIT',
  'DAILY_REQUEST_LIMIT',
  'OVERDUE_LOAN',
  'LOAN_LIMIT',
  'REQUEST_LIMIT',
  'ALREADY_REQUESTED',
  'REQUEST_NOT_FOUND',
  'SKIP_REASON_REQUIRED',
  'INVALID_DUE_DATE',
] as const;

type KnownCode = (typeof KNOWN_CODES)[number];

function isKnownCode(code: string): code is KnownCode {
  return (KNOWN_CODES as readonly string[]).includes(code);
}

export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError && isKnownCode(error.code)) {
    return t(`apiErrors.${error.code}`);
  }
  return t('apiErrors.UNKNOWN');
}
