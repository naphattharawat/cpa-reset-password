import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit } from '@/lib/db';
import { setPassword, userExists } from '@/lib/hosxp';
import { validatePassword } from '@/lib/policy';

// admin ตั้งรหัสผ่านใหม่ให้ user โดยตรง
export async function POST(req: NextRequest, { params }: { params: { loginname: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const loginname = decodeURIComponent(params.loginname);
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string') return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  const problems = validatePassword(password, loginname);
  if (problems.length) {
    return NextResponse.json({ error: 'รหัสผ่านไม่ผ่านนโยบาย', problems }, { status: 422 });
  }
  try {
    if (!(await userExists(loginname))) return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 });
    await setPassword(loginname, password);
    await audit(admin, 'set_password', loginname, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'เปลี่ยนรหัสผ่านไม่สำเร็จ' }, { status: 500 });
  }
}
