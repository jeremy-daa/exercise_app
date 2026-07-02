import crypto from 'crypto';

/**
 * Hashes a 6-digit PIN string using PBKDF2.
 * Returns the salt and hash in the format: salt:hash
 */
export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(pin, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Validates a 6-digit PIN against the stored hash.
 */
export function verifyPin(pin: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split(':');
    if (parts.length < 2) return false;
    const salt = parts[0];
    const hash = parts[1];
    const checkHash = crypto.pbkdf2Sync(pin, salt, 10000, 64, 'sha512').toString('hex');
    return hash === checkHash;
  } catch {
    return false;
  }
}
