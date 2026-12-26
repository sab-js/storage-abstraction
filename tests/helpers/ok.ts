import assert from "node:assert/strict";

type Result<T> = { value: T | null; error: string | null };

// Asserts success and returns the value with the null removed from its type
export function ok<T>(r: Result<T>): T {
  assert.equal(r.error, null);
  assert.notEqual(r.value, null);
  return r.value as T;
}
