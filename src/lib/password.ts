/**
 * Strong, easy-to-read random passwords (browser or Node, uses Web Crypto).
 * Leaves out look-alike characters (0/O, 1/l/I) so staff can read them out
 * over the phone without mistakes.
 */
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "@#$%&*!?";
const ALL = LOWER + UPPER + DIGITS + SYMBOLS;

/** Uniform random integer in [0, max) using rejection sampling (no modulo bias). */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

const pick = (chars: string) => chars[randomInt(chars.length)];

export function generatePassword(length = 12): string {
  if (length < 8) throw new Error("Password length must be at least 8");
  // One from each group guarantees it passes any "letters + digits + symbols" rule.
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(ALL));
  // Fisher–Yates shuffle so the guaranteed characters aren't always first.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
