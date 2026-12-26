import type * as Native from './push';

export type { PushState } from './push';

/** The browser has none: the app says so where it matters. */
export const pushState: typeof Native.pushState = async () => 'missing';
export const askPush: typeof Native.askPush = async () => 'missing';
export const pushToken: typeof Native.pushToken = async () => null;
export const onNewPushToken: typeof Native.onNewPushToken = () => () => undefined;
export const onPushTap: typeof Native.onPushTap = () => () => undefined;
export const clearNotices: typeof Native.clearNotices = async () => undefined;
export const openPhoneSettings: typeof Native.openPhoneSettings = async () => undefined;
