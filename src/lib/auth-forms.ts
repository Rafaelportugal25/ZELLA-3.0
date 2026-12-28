import { z } from 'zod';

import { MIN_AGE } from '@/config/backend';

import { copy } from './copy';
import { ageOn, parseBirthDate } from './dates';
import { isCommonPassword, isFreeName } from './names';

const errors = copy.auth.errors;

const email = z.string().trim().toLowerCase().pipe(z.email(errors.email));
// 72 is where the server stops reading.
const password = z
  .string()
  .min(12, errors.password)
  .max(72, errors.password)
  // The server asks for both, and counts only the letters without an accent.
  .refine((text) => /[a-z]/i.test(text) && /[0-9]/.test(text), errors.passwordMix)
  .refine((text) => !isCommonPassword(text), copy.errors.weak_password);
/** Typed as dd/mm/yyyy; comes out as yyyy-mm-dd. */
const birthDate = z.string().transform((text, context) => {
  const date = parseBirthDate(text);
  if (date) return date;
  context.addIssue({ code: 'custom', message: errors.birthDate });
  return z.NEVER;
});

export const isUnderage = (date: string) => ageOn(date) < MIN_AGE;

// An old password may be shorter than what is asked now.
export const LoginForm = z.object({ email, password: z.string().min(1, errors.passwordEmpty) });
export const SignupForm = z.object({
  name: z
    .string()
    .trim()
    .min(2, errors.name)
    .refine((name) => isFreeName(name), copy.errors.name_reserved),
  email,
  birthDate,
  password,
  terms: z.boolean().refine((accepted) => accepted, errors.terms),
});
export const EmailForm = z.object({ email });
export const NewEmailForm = LoginForm;
export const BirthForm = z.object({ birthDate });
export const NewPasswordForm = z
  .object({ current: z.string(), next: password, repeat: z.string() })
  .refine(({ next, repeat }) => next === repeat, { path: ['repeat'], message: errors.repeat });

/** First message of each invalid field; empty when the form is valid. */
export function formErrors<T extends object>(
  schema: z.ZodType<unknown, T>,
  values: T,
): Partial<Record<keyof T, string>> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const out: Partial<Record<keyof T, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof T;
    out[field] ??= issue.message;
  }
  return out;
}
