import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit } from '@/lib/db';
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
  const { action } = await req.json().catch(() => ({}));
  if (action !== 'disable' && action !== 'restore') {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }
  try {
    const count = action === 'disable' ? await disableAll(admin) : await restoreAll();
    await audit(admin, action === 'disable' ? 'providerid_disable_all' : 'providerid_restore_all', `count:${count}`, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ ok: true, count });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'ดำเนินการไม่สำเร็จ' }, { status: 500 });
  }
}
