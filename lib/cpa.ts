import crypto from 'crypto';

export const PROVIDERS = ['providerid', 'thaid', 'mymoph', 'ldap'] as const;
export type Provider = (typeof PROVIDERS)[number];

export function cpaConfig() {
  const base = (process.env.CPA_AUTH_BASE_URL || 'https://m.cpa.moph.go.th').replace(/\/+$/, '');
  const appBase = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return {
    enabled: (process.env.CPA_AUTH_ENABLED || '').toLowerCase() === 'true',
    base,
    clientId: process.env.CPA_AUTH_CLIENT_ID || '',
    clientSecret: process.env.CPA_AUTH_CLIENT_SECRET || '',
    scope: process.env.CPA_AUTH_SCOPE || 'openid profile cid department',
    redirectUri: process.env.CPA_AUTH_REDIRECT_URI || `${appBase}/auth/callback`,
  };
}

// ---- state ที่เข้ารหัส (stateless: ไม่เก็บ verifier ใน memory) ----
const key = () =>
  crypto
    .createHash('sha256')
    .update(`cpa-state:${process.env.SESSION_SECRET || 'dev-insecure-secret'}`)
    .digest();

const STATE_TTL_MS = 10 * 60 * 1000;

export function sealState(verifier: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const plain = JSON.stringify({ v: verifier, e: Date.now() + STATE_TTL_MS });
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}

/** คืน verifier หรือ null ถ้า state ถูกแก้ไข/หมดอายุ */
export function openState(state: string): string | null {
  try {
    if (typeof state !== 'string' || state.length < 16 || state.length > 256) return null;
    const buf = Buffer.from(state, 'base64url');
    if (buf.length < 12 + 16 + 1) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    const plain = Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
    const { v, e } = JSON.parse(plain);
    if (typeof v !== 'string' || typeof e !== 'number' || Date.now() > e) return null;
    return v;
  } catch {
    return null;
  }
}

export function newVerifier(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function challengeOf(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}
