import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit, clientIp } from '@/lib/db';
import { disableAll, getState, restoreAll } from '@/lib/providerid';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    return NextResponse.json(await getState());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'อ่านข้อมูลตาราง doctor ไม่สำเร็จ' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = clientIp(req);
  const { action } = await req.json().catch(() => ({}));
  if (action !== 'disable' && action !== 'restore') {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }
  const name = action === 'disable' ? 'providerid_disable_all' : 'providerid_restore_all';
  try {
    const count = action === 'disable' ? await disableAll(admin) : await restoreAll();
    await audit(admin, name, 'doctor.force_provider_id_login', ip, { result: 'ok', count });
    return NextResponse.json({ ok: true, count });
  } catch (e) {
    console.error(e);
    await audit(admin, name, 'doctor.force_provider_id_login', ip, { result: 'fail', reason: 'error' });
    return NextResponse.json({ error: 'ดำเนินการไม่สำเร็จ' }, { status: 500 });
  }
}
