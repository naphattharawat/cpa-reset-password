import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin, currentAdminCid } from '@/lib/auth';
import { envCids, isCid, removeAdmin } from '@/lib/admins';
import { audit } from '@/lib/db';

export async function DELETE(req: NextRequest, { params }: { params: { cid: string } }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const cid = params.cid;
  if (!isCid(cid)) return NextResponse.json({ error: 'cid ไม่ถูกต้อง' }, { status: 400 });
  if (envCids().has(cid)) {
    return NextResponse.json({ error: 'ผู้ดูแลที่กำหนดใน .env ลบผ่านหน้าเว็บไม่ได้' }, { status: 403 });
  }
  if ((await currentAdminCid()) === cid) {
    return NextResponse.json({ error: 'ลบบัญชีที่กำลังใช้งานอยู่ไม่ได้' }, { status: 403 });
  }
  try {
    if (!(await removeAdmin(cid))) return NextResponse.json({ error: 'ไม่พบผู้ดูแลนี้' }, { status: 404 });
    await audit(admin, 'remove_admin', `cid:***${cid.slice(-4)}`, req.headers.get('x-forwarded-for'));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'ลบผู้ดูแลไม่สำเร็จ' }, { status: 500 });
  }
}
