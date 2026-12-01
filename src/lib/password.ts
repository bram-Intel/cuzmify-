import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

const KEY_LENGTH = 64;
const RESET_TTL_MS = 30 * 60 * 1000;

function getResetSecret(): string {
  return process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || 'cuzmify-dev-reset-secret';
}

/**
 * Hashes a plain-text password using Node's built-in scrypt KDF.
 * Stored format: `scrypt$<saltHex>$<derivedKeyHex>`
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plain-text password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const [, salt, hashHex] = parts;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Generates a 30-minute single-use password reset token bound to the user's current password hash.
 */
export function createPasswordResetToken(email: string, currentPasswordHash: string | null): string {
  const exp = Date.now() + RESET_TTL_MS;
  const fp = (currentPasswordHash || 'none').slice(0, 24);
  const payload = Buffer.from(JSON.stringify({ email, exp, fp }), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getResetSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyPasswordResetToken(
  token: string,
  lookupHash: (email: string) => Promise<string | null | undefined>
): Promise<{ valid: boolean; email?: string }> {
  return (async () => {
    try {
      const [payload, sig] = token.split('.');
      if (!payload || !sig) return { valid: false };
      const expectedSig = createHmac('sha256', getResetSecret()).update(payload).digest('base64url');
      const sigBuf = Buffer.from(sig);
      const expBuf = Buffer.from(expectedSig);
      if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
        return { valid: false };
      }
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        email?: string;
        exp?: number;
        fp?: string;
      };
      if (!parsed.email || !parsed.exp || Date.now() > parsed.exp) {
        return { valid: false };
      }
      const currentHash = await lookupHash(parsed.email);
      if (currentHash === undefined) return { valid: false };
      const expectedFp = (currentHash || 'none').slice(0, 24);
      if (parsed.fp !== expectedFp) return { valid: false };
      return { valid: true, email: parsed.email };
    } catch {
      return { valid: false };
    }
  })();
}
