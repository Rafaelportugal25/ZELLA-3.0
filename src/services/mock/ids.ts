let lastId = 0;
/** Unique across reloads. */
export const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${(lastId++).toString(36)}`;
export const now = () => new Date().toISOString();
