// ส่วนที่ใช้ได้ทั้ง Edge (middleware) และ Node — ห้าม import module ของ Node ที่นี่
import { SignJWT, jwtVerify } from 'jose';

export const COOKIE = 'rp_session';
const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET || 'dev-insecure-secret');

export async function createSession(username: string, cid?: string): Promise<string> {
  return new SignJWT({ sub: username, ...(cid ? { cid } : {}) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret());
}

export async function readClaims(token?: string): Promise<{ sub: string; cid?: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return { sub: payload.sub, cid: typeof payload.cid === 'string' ? payload.cid : undefined };
  } catch {
    return null;
  }
}

export async function readSession(token?: string): Promise<string | null> {
  return (await readClaims(token))?.sub ?? null;
}
