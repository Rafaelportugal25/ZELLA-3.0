/**
 * Where a notice of the phone may lead: only a screen of this app that a notice has a reason to open.
 * What arrives from outside is never trusted as an address.
 */
const ALLOWED =
  /^\/(?:(?:post|event|activity|community|challenge|achievement|messages|profile)\/[\w-]{1,64}|people(?:\?tab=requests)?|events|messages|notifications|admin|pro|xp|coach|profile\/me)$/;

export const noticeLink = (href: unknown): string =>
  typeof href === 'string' && ALLOWED.test(href) ? href : '/notifications';
