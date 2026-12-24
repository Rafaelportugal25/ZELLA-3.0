import { z } from 'zod';

import { copy } from './copy';

const errors = copy.auth.errors;

const email = z.string().trim().toLowerCase().pipe(z.email(errors.email));
const password = z.string().min(6, errors.password);

export const LoginForm = z.object({ email, password });
export const SignupForm = LoginForm.extend({
  name: z.string().trim().min(2, errors.name),
  terms: z.boolean().refine((accepted) => accepted, errors.terms),
});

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
