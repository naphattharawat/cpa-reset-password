import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { readRecent } from '@/lib/auditlog';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await currentAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const n = Math.min(1000, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 300));
  try {
    return NextResponse.json({ entries: await readRecent(n) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'อ่านประวัติไม่สำเร็จ' }, { status: 500 });
  }
}
