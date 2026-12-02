import crypto from 'crypto';
import { cookies } from 'next/headers';
import { COOKIE, readClaims, readSession } from './session';

const safeEq = (a: string, b: string) => {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

/**
 * ตรวจ login ของ admin — ตอนนี้ใช้ ADMIN_USERNAME / ADMIN_PASSWORD จาก .env ชั่วคราว
 * เมื่อได้ระบบ login จริง ให้แก้เฉพาะฟังก์ชันนี้ (คืน username ถ้าผ่าน, null ถ้าไม่ผ่าน)
 */
export async function verifyAdmin(username: string, password: string): Promise<string | null> {
  const u = process.env.ADMIN_USERNAME;
  const p = process.env.ADMIN_PASSWORD;
  if (!u || !p) return null;
  const okU = safeEq(username, u);
  const okP = safeEq(password, p);
  return okU && okP ? u : null;
}

/** ใช้ใน route handler: คืน username ของ admin ที่ login อยู่ */
export async function currentAdmin(): Promise<string | null> {
  return readSession(cookies().get(COOKIE)?.value);
}

/** cid ของผู้ที่ login ผ่าน CPA (ถ้ามี) */
export async function currentAdminCid(): Promise<string | null> {
  return (await readClaims(cookies().get(COOKIE)?.value))?.cid ?? null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: (process.env.BASE_URL || '').startsWith('https://'),
  path: process.env.NEXT_PUBLIC_BASE_PATH || '/',
  maxAge: 60 * 60 * 8,
};
