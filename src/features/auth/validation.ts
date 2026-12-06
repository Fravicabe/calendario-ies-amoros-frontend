import type { TFunction } from 'i18next';

// Mismos límites que el backend (src/modules/auth/password.ts): el backend vuelve a
// comprobarlos y además mira si la contraseña aparece en filtraciones (Have I Been Pwned).
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
// 64 caracteres hexadecimales (los anteriores, en base64url, siguen valiendo hasta caducar).
export const INVITATION_TOKEN = /^(?:[0-9a-f]{64}|[A-Za-z0-9_-]{43})$/;

export type PasswordProblem = 'required' | 'tooShort' | 'tooLong';

export function passwordProblem(password: string): PasswordProblem | null {
  if (password.length === 0) return 'required';
  // Se cuenta igual que el backend (String.length).
  if (password.length < PASSWORD_MIN_LENGTH) return 'tooShort';
  if (password.length > PASSWORD_MAX_LENGTH) return 'tooLong';
  return null;
}

/** Correo del profesorado y la administración: el backend solo acepta cuentas @edu.gva.es. */
export const STAFF_EMAIL = /^[a-z0-9._%+-]+@edu\.gva\.es$/;

/** Correo de alumnado (@alu.edu.gva.es). */
export const STUDENT_EMAIL = /^[a-z0-9._%+-]+@alu\.edu\.gva\.es$/;

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= EMAIL_MAX_LENGTH;
}

export interface NewPasswordValues {
  password: string;
  repeat: string;
}

export interface NewPasswordErrors {
  password?: string;
  repeat?: string;
}

/** Comprueba la contraseña nueva antes de enviarla (el backend vuelve a comprobarla). */
export function validateNewPassword(
  t: TFunction,
  { password, repeat }: NewPasswordValues,
): NewPasswordErrors {
  const errors: NewPasswordErrors = {};
  const problem = passwordProblem(password);
  if (problem) errors.password = t(`auth.errors.${problem}`, { min: PASSWORD_MIN_LENGTH });
  if (!errors.password && repeat !== password) errors.repeat = t('auth.errors.mismatch');
  return errors;
}
