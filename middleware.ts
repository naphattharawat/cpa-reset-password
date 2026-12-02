import { NextRequest, NextResponse } from 'next/server';
import { readSession, COOKIE } from '@/lib/session';

// path (ไม่รวม basePath) ที่เข้าได้โดยไม่ต้อง login
const PUBLIC = [
  /^\/login$/,
  /^\/reset\//,
  /^\/api\/login$/,
  /^\/api\/reset\//,
  /^\/auth\//,
  /^\/assets\//,
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();

  const user = await readSession(req.cookies.get(COOKIE)?.value);
  if (user) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/', '/((?!_next/|favicon.ico).*)'] };
