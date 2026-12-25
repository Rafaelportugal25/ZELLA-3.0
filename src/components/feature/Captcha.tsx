/**
 * "Are you a person?", by Cloudflare Turnstile. It needs a page, so the phone apps have none and
 * count on the limits of the server.
 */
export const useCaptcha = () => ({
  /** False while the answer has not arrived. */
  ready: true,
  token: undefined as string | undefined,
  /** Each answer is good for one request. */
  renew: () => undefined as void,
  widget: null,
});
