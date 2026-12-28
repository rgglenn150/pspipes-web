import type { Result } from "./types";

/**
 * Gives every save a key, so the backend records it once (FR-011). When it isn't known whether a save arrived,
 * because the connection or the backend failed, sending the same thing again uses the same key.
 *
 * Once a later save to the same record has worked, its page shows what is really stored. Doing the earlier thing
 * again is then a new decision and gets a new key, for example accepting a quote again after undoing that.
 */
export function makeKeyed(newKey: () => string) {
  let made = 0;
  const unsettled = new Map<string, { key: string; record: string }>();
  return function keyed<Args extends unknown[], T>(kind: string, save: (key: string, ...args: Args) => Promise<Result<T>>) {
    const which = ++made;
    return async (...args: Args): Promise<Result<T>> => {
      const record = `${kind} ${recordOf(args[0])}`;
      const content = JSON.stringify([which, args]);
      const { key } = unsettled.get(content) ?? { key: newKey() };
      unsettled.set(content, { key, record });
      const result = await save(key, ...args);
      if (result.ok) {
        for (const [other, entry] of unsettled) if (entry.record === record) unsettled.delete(other);
      }
      if (result.ok || (result.error !== "unavailable" && result.error !== "failed")) unsettled.delete(content);
      return result;
    };
  };
}

function recordOf(first: unknown): number | "new" {
  if (typeof first === "number") return first;
  const id = first && typeof first === "object" && "id" in first ? first.id : null;
  return typeof id === "number" ? id : "new";
}

export const keyed = makeKeyed(() => crypto.randomUUID());
