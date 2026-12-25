import { ServiceError } from '../errors';
import type { Page } from '../types';

export { ServiceError };

/** Fake network. Tests set the latency to zero; `failing` lets screens show their error state. */
/** `replyMs`: how long people take to answer a message. */
export const network = { minMs: 300, maxMs: 700, replyMs: 2000, failing: false };

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Reads wait for the network. */
export async function read<T>(load: () => T): Promise<T> {
  await wait(network.minMs + Math.random() * (network.maxMs - network.minMs));
  if (network.failing) throw new ServiceError('network');
  return load();
}

/** Writes land at once, so an action is never lost by closing the app too early. */
export async function write<T>(save: () => T): Promise<T> {
  if (network.failing) throw new ServiceError('network');
  return save();
}

export function found<T>(value: T | undefined): T {
  if (value === undefined) throw new ServiceError('not_found');
  return value;
}

/** The demo is small: everything fits in one page. */
export const onePage = <T>(items: T[]): Page<T> => ({ items, nextCursor: null });
