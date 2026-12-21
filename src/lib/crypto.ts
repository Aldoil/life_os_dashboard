/**
 * Constant-time string comparison for bearer-secret checks (e.g. the
 * internal sync dispatcher's shared secret). A naive `===` leaks timing
 * information proportional to the number of matching leading characters;
 * this always compares every character regardless of where the strings
 * first differ, and never short-circuits on length.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const maxLength = Math.max(a.length, b.length);
  let result = a.length === b.length ? 0 : 1;
  for (let i = 0; i < maxLength; i += 1) {
    const charA = i < a.length ? a.charCodeAt(i) : 0;
    const charB = i < b.length ? b.charCodeAt(i) : 0;
    result |= charA ^ charB;
  }
  return result === 0;
}
