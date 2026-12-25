import { newId } from './client';

const pending = new Map<string, string>();

/**
 * Keeps the id of what is being created until the server confirms it. After a lost answer, the
 * next try sends the same id and the server does not create a second one.
 */
export async function once<T>(what: string, create: (id: string) => Promise<T>): Promise<T> {
  const id = pending.get(what) ?? newId();
  pending.set(what, id);
  const result = await create(id);
  pending.delete(what);
  return result;
}
