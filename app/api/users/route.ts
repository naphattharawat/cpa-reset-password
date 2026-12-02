import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { audit, clientIp } from '@/lib/db';
import { searchUsers } from '@/lib/hosxp';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) return NextResponse.json({ error: 'พิมพ์อย่างน้อย 2 ตัวอักษร' }, { status: 400 });
  try {
    const users = await searchUsers(q);
    await audit(admin, 'search_user', q, clientIp(req), { result: 'ok', count: users.length });
    return NextResponse.json({ users });
  } catch (e) {
    console.error(e);
    await audit(admin, 'search_user', q, clientIp(req), { result: 'fail', reason: 'db_error' });
    return NextResponse.json({ error: 'เชื่อมต่อฐานข้อมูล HOSxP ไม่ได้' }, { status: 500 });
  }
}
