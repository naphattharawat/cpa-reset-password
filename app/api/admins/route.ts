import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { addAdmin, isCid, listAdmins } from '@/lib/admins';
import { audit, clientIp, maskCid } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    return NextResponse.json({ admins: await listAdmins() });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'อ่านรายชื่อผู้ดูแลไม่สำเร็จ' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = clientIp(req);
  const { cid, name } = await req.json().catch(() => ({}));
  const c = typeof cid === 'string' ? cid.replace(/[\s-]/g, '') : '';
  if (!isCid(c)) {
    await audit(admin, 'add_admin', '-', ip, { result: 'fail', reason: 'invalid_cid' });
    return NextResponse.json({ error: 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก' }, { status: 400 });
  }
  const n = typeof name === 'string' ? name.trim().slice(0, 128) : '';
  try {
    if (!(await addAdmin(c, n, admin))) {
      await audit(admin, 'add_admin', maskCid(c), ip, { result: 'fail', reason: 'duplicate' });
      return NextResponse.json({ error: 'มีผู้ดูแลนี้อยู่แล้ว' }, { status: 409 });
    }
    await audit(admin, 'add_admin', maskCid(c), ip, { result: 'ok' });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    await audit(admin, 'add_admin', maskCid(c), ip, { result: 'fail', reason: 'error' });
    return NextResponse.json({ error: 'เพิ่มผู้ดูแลไม่สำเร็จ' }, { status: 500 });
  }
}
