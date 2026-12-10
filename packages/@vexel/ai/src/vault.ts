/**
 * @vexel/ai — Encrypted BYOK Key Vault
 *
 * Encrypts and decrypts user-supplied API keys with AES-256-GCM before
 * storing them in PostgreSQL (`workspace_ai_keys`).
 */

import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;
const VERSION_PREFIX = 'v1';

function deriveVaultKey(secretOverride?: string): Buffer {
  const rawSecret =
    secretOverride ||
    process.env.VEXEL_ENCRYPTION_SECRET ||
    process.env.PAGE_AUTH_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawSecret || rawSecret.trim().length < 16) {
    throw new Error(
      'Missing VEXEL_ENCRYPTION_SECRET (min 16 chars) required for BYOK key vault encryption.'
    );
  }

  return crypto.scryptSync(rawSecret, 'vexel-byok-vault-salt-v1', KEY_BYTES);
}

export function encryptByokKey(plaintextKey: string, secretOverride?: string): string {
  const trimmed = plaintextKey.trim();
  if (!trimmed) {
    throw new Error('Cannot encrypt an empty API key.');
  }

  const key = deriveVaultKey(secretOverride);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptByokKey(encryptedPayload: string, secretOverride?: string): string {
  const parts = encryptedPayload.split('.');
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Invalid encrypted BYOK payload format.');
  }

  const [, ivB64, tagB64, cipherB64] = parts;
  const key = deriveVaultKey(secretOverride);
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function maskSecretKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.length <= 8) {
    return '••••';
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
