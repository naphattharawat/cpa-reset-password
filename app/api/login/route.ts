import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin, sessionCookieOptions } from '@/lib/auth';
import { createSession, COOKIE } from '@/lib/session';

export async function POST(req: NextRequest) {
  const { username, password } = await req.json().catch(() => ({}));
  if (typeof username !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }
  const admin = await verifyAdmin(username, password);
  if (!admin) {
    return NextResponse.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await createSession(admin), sessionCookieOptions);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return res;
}
