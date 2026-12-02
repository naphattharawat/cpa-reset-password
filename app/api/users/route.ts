import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { searchUsers } from '@/lib/hosxp';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await currentAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) return NextResponse.json({ error: 'พิมพ์อย่างน้อย 2 ตัวอักษร' }, { status: 400 });
  try {
    return NextResponse.json({ users: await searchUsers(q) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'เชื่อมต่อฐานข้อมูล HOSxP ไม่ได้' }, { status: 500 });
  }
}
