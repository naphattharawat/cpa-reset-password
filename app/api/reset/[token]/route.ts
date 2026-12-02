import { NextRequest, NextResponse } from 'next/server';
import { audit } from '@/lib/db';
import { setPassword } from '@/lib/hosxp';
import { validatePassword } from '@/lib/policy';
import { consumeToken, peekToken, releaseToken } from '@/lib/tokens';

export const dynamic = 'force-dynamic';

// ตรวจว่าลิงก์ยังใช้ได้ไหม
export async function GET(_: NextRequest, { params }: { params: { token: string } }) {
  const t = await peekToken(params.token).catch(() => null);
  if (!t) return NextResponse.json({ error: 'ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้ไปแล้ว' }, { status: 410 });
  return NextResponse.json({ loginname: t.loginname });
}

// user ตั้งรหัสผ่านใหม่ผ่านลิงก์ (ใช้ได้ครั้งเดียว)
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string') return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  const peek = await peekToken(params.token).catch(() => null);
  if (!peek) return NextResponse.json({ error: 'ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้ไปแล้ว' }, { status: 410 });

  const problems = validatePassword(password, peek.loginname);
  if (problems.length) {
    return NextResponse.json({ error: 'รหัสผ่านไม่ผ่านนโยบาย', problems }, { status: 422 });
  }

  // claim token แบบ atomic ก่อนเปลี่ยนรหัส กันใช้ซ้ำพร้อมกัน
  const loginname = await consumeToken(params.token);
  if (!loginname) return NextResponse.json({ error: 'ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้ไปแล้ว' }, { status: 410 });
  try {
    await setPassword(loginname, password);
    await audit(`user:${loginname}`, 'reset_via_link', loginname, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    await releaseToken(params.token).catch(() => {});
    return NextResponse.json({ error: 'เปลี่ยนรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
