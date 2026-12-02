import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin, currentAdminCid } from '@/lib/auth';
import { envCids, isCid, removeAdmin } from '@/lib/admins';
import { audit, clientIp, maskCid } from '@/lib/db';

export async function DELETE(req: NextRequest, { params }: { params: { cid: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = clientIp(req);
  const cid = params.cid;
  if (!isCid(cid)) return NextResponse.json({ error: 'cid ไม่ถูกต้อง' }, { status: 400 });
  const t = maskCid(cid);
  if (envCids().has(cid)) {
    await audit(admin, 'remove_admin', t, ip, { result: 'fail', reason: 'env_admin' });
    return NextResponse.json({ error: 'ผู้ดูแลที่กำหนดใน .env ลบผ่านหน้าเว็บไม่ได้' }, { status: 403 });
  }
  if ((await currentAdminCid()) === cid) {
    await audit(admin, 'remove_admin', t, ip, { result: 'fail', reason: 'self' });
    return NextResponse.json({ error: 'ลบบัญชีที่กำลังใช้งานอยู่ไม่ได้' }, { status: 403 });
  }
  try {
    if (!(await removeAdmin(cid))) {
      await audit(admin, 'remove_admin', t, ip, { result: 'fail', reason: 'not_found' });
      return NextResponse.json({ error: 'ไม่พบผู้ดูแลนี้' }, { status: 404 });
    }
    await audit(admin, 'remove_admin', t, ip, { result: 'ok' });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    await audit(admin, 'remove_admin', t, ip, { result: 'fail', reason: 'error' });
    return NextResponse.json({ error: 'ลบผู้ดูแลไม่สำเร็จ' }, { status: 500 });
  }
}
