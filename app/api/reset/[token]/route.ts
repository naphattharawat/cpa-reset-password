import { NextRequest, NextResponse } from 'next/server';
import { audit, clientIp } from '@/lib/db';
import { setPassword } from '@/lib/hosxp';
import { validatePassword } from '@/lib/policy';
import { consumeToken, peekToken, releaseToken } from '@/lib/tokens';

export const dynamic = 'force-dynamic';
const INVALID = 'ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้ไปแล้ว';

// ตรวจว่าลิงก์ยังใช้ได้ไหม (audit ไม่เก็บตัว token)
export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  const ip = clientIp(req);
  const t = await peekToken(params.token).catch(() => null);
  if (!t) {
    await audit('anonymous', 'open_link', '-', ip, { result: 'fail', reason: 'invalid_or_expired' });
    return NextResponse.json({ error: INVALID }, { status: 410 });
  }
  await audit(`user:${t.loginname}`, 'open_link', t.loginname, ip, { result: 'ok' });
  return NextResponse.json({ loginname: t.loginname });
}

// user ตั้งรหัสผ่านใหม่ผ่านลิงก์ (ใช้ได้ครั้งเดียว)
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const ip = clientIp(req);
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string') return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  const peek = await peekToken(params.token).catch(() => null);
  if (!peek) {
    await audit('anonymous', 'reset_via_link', '-', ip, { result: 'fail', reason: 'invalid_or_expired' });
    return NextResponse.json({ error: INVALID }, { status: 410 });
  }
  const actor = `user:${peek.loginname}`;

  const problems = validatePassword(password, peek.loginname);
  if (problems.length) {
    await audit(actor, 'reset_via_link', peek.loginname, ip, { result: 'fail', reason: 'policy' });
    return NextResponse.json({ error: 'รหัสผ่านไม่ผ่านนโยบาย', problems }, { status: 422 });
  }

  // claim token แบบ atomic ก่อนเปลี่ยนรหัส กันใช้ซ้ำพร้อมกัน
  const loginname = await consumeToken(params.token);
  if (!loginname) {
    await audit(actor, 'reset_via_link', peek.loginname, ip, { result: 'fail', reason: 'already_used' });
    return NextResponse.json({ error: INVALID }, { status: 410 });
  }
  try {
    await setPassword(loginname, password);
    await audit(actor, 'reset_via_link', loginname, ip, { result: 'ok' });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    await releaseToken(params.token).catch(() => {});
    await audit(actor, 'reset_via_link', loginname, ip, { result: 'fail', reason: 'db_error' });
    return NextResponse.json({ error: 'เปลี่ยนรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
