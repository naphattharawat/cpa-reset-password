import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit } from '@/lib/db';
import { userExists } from '@/lib/hosxp';
import { createToken } from '@/lib/tokens';

// admin สร้างลิงก์ one-time ให้ user ตั้งรหัสเอง
export async function POST(req: NextRequest, { params }: { params: { loginname: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const loginname = decodeURIComponent(params.loginname);
  try {
    if (!(await userExists(loginname))) return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 });
    const { url, hours } = await createToken(loginname, admin);
    await audit(admin, 'create_link', loginname, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ url, hours });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'สร้างลิงก์ไม่สำเร็จ' }, { status: 500 });
  }
}
