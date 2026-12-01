import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

function getDerivedKey(): Buffer {
  const rawSecret =
    process.env.ENCRYPTION_SECRET ||
    process.env.SKILLS_SYNC_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'agent-coding-default-fallback-key';
  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptSecret(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) return '';
  const key = getDerivedKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(trimmed, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join('.');
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const parts = payload.split('.');
  if (parts.length !== 3) return null;
  try {
    const key = getDerivedKey();
    const iv = Buffer.from(parts[0], 'base64');
    const authTag = Buffer.from(parts[1], 'base64');
    const encrypted = Buffer.from(parts[2], 'base64');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}
