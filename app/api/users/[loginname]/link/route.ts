import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit, clientIp } from '@/lib/db';
import { userExists } from '@/lib/hosxp';
import { createToken } from '@/lib/tokens';

// admin สร้างลิงก์ one-time ให้ user ตั้งรหัสเอง (ไม่เก็บตัวลิงก์/token ใน audit)
export async function POST(req: NextRequest, { params }: { params: { loginname: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = clientIp(req);

  const loginname = decodeURIComponent(params.loginname);
  try {
    if (!(await userExists(loginname))) {
      await audit(admin, 'create_link', loginname, ip, { result: 'fail', reason: 'user_not_found' });
      return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 });
    }
    const { url, hours } = await createToken(loginname, admin);
    await audit(admin, 'create_link', loginname, ip, { result: 'ok', ttl_hours: hours });
    return NextResponse.json({ url, hours });
  } catch (e) {
    console.error(e);
    await audit(admin, 'create_link', loginname, ip, {
      result: 'fail',
      reason: 'error',
      error: e instanceof Error ? e.message.slice(0, 200) : 'unknown',
    });
    return NextResponse.json({ error: 'สร้างลิงก์ไม่สำเร็จ' }, { status: 500 });
  }
}
