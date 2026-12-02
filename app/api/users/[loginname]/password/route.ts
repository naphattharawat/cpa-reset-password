import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit, clientIp } from '@/lib/db';
import { setPassword, userExists } from '@/lib/hosxp';
import { validatePassword } from '@/lib/policy';

// admin ตั้งรหัสผ่านใหม่ให้ user โดยตรง
export async function POST(req: NextRequest, { params }: { params: { loginname: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = clientIp(req);

  const loginname = decodeURIComponent(params.loginname);
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string') return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  const problems = validatePassword(password, loginname);
  if (problems.length) {
    await audit(admin, 'set_password', loginname, ip, { result: 'fail', reason: 'policy' });
    return NextResponse.json({ error: 'รหัสผ่านไม่ผ่านนโยบาย', problems }, { status: 422 });
  }
  try {
    if (!(await userExists(loginname))) {
      await audit(admin, 'set_password', loginname, ip, { result: 'fail', reason: 'user_not_found' });
      return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 });
    }
    await setPassword(loginname, password);
    await audit(admin, 'set_password', loginname, ip, { result: 'ok' });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    await audit(admin, 'set_password', loginname, ip, { result: 'fail', reason: 'db_error' });
    return NextResponse.json({ error: 'เปลี่ยนรหัสผ่านไม่สำเร็จ' }, { status: 500 });
  }
}
