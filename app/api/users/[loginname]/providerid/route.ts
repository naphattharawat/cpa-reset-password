import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit } from '@/lib/db';
import { setUserProviderLogin } from '@/lib/providerid';

// เปิด/ปิด doctor.force_provider_id_login ของ user รายคน
export async function POST(req: NextRequest, { params }: { params: { loginname: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { enabled } = await req.json().catch(() => ({}));
  if (typeof enabled !== 'boolean') return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  const loginname = decodeURIComponent(params.loginname);
  try {
    if ((await setUserProviderLogin(loginname, enabled)) === 'nodoctor') {
      return NextResponse.json({ error: 'user นี้ไม่ได้ผูกกับ doctor (opduser.doctorcode) จึงตั้งค่าไม่ได้' }, { status: 404 });
    }
    await audit(admin, enabled ? 'providerid_on' : 'providerid_off', loginname, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ ok: true, enabled });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'บันทึกไม่สำเร็จ' }, { status: 500 });
  }
}
