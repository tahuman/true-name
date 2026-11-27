/**
 * Returns the allowed entry that equals `value` when capital letters are ignored,
 * or `undefined` when none does. No trimming or other fixing is done.
 * Uses `toLowerCase()` (not `toLocaleLowerCase()`) so the result is the same on every machine.
 */
export function matchIgnoringCase<T extends string>(
  value: string,
  allowed: readonly T[],
): T | undefined {
  const lowered = value.toLowerCase();
  return allowed.find((entry) => entry.toLowerCase() === lowered);
}
