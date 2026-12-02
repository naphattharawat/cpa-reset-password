import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin, verifyAdmin, sessionCookieOptions } from '@/lib/auth';
import { audit, clientIp } from '@/lib/db';
import { createSession, COOKIE } from '@/lib/session';

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const { username, password } = await req.json().catch(() => ({}));
  if (typeof username !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }
  const admin = await verifyAdmin(username, password);
  if (!admin) {
    await audit(username || '-', 'login_failed', '-', ip, { result: 'fail', method: 'local' });
    return NextResponse.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }
  await audit(admin, 'login_local', '-', ip, { result: 'ok' });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await createSession(admin), sessionCookieOptions);
  return res;
}

export async function DELETE(req: NextRequest) {
  const admin = await currentAdmin();
  if (admin) await audit(admin, 'logout', '-', clientIp(req), { result: 'ok' });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return res;
}
