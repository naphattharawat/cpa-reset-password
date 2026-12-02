import { NextRequest, NextResponse } from 'next/server';
import { sessionCookieOptions } from '@/lib/auth';
import { claimFirstAdmin, isAdminCid, touchLogin } from '@/lib/admins';
import { cpaConfig, openState } from '@/lib/cpa';
import { audit } from '@/lib/db';
import { COOKIE, createSession } from '@/lib/session';

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const cfg = cpaConfig();
  if (!cfg.enabled || !cfg.clientId) return fail(503, 'ยังไม่ได้เปิดใช้งาน CPA SSO');

  const { code, state } = await req.json().catch(() => ({}));
  if (typeof code !== 'string' || typeof state !== 'string' || !code) {
    return fail(400, 'ข้อมูลไม่ครบถ้วน');
  }
  const verifier = openState(state);
  if (!verifier) return fail(401, 'สถานะการเข้าสู่ระบบไม่ถูกต้องหรือหมดอายุ กรุณาเริ่มเข้าสู่ระบบใหม่');

  // 1) แลก code เป็น access token
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: cfg.redirectUri,
    code_verifier: verifier,
  });
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (cfg.clientSecret) {
    headers.Authorization = 'Basic ' + Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  } else {
    body.set('client_id', cfg.clientId);
  }

  let accessToken: string | undefined;
  try {
    const r = await fetch(`${cfg.base}/auth/token`, { method: 'POST', headers, body, cache: 'no-store' });
    if (!r.ok) {
      console.error('CPA token endpoint status', r.status);
      return fail(401, 'แลกรหัสเข้าสู่ระบบไม่สำเร็จ (รหัสอาจหมดอายุหรือถูกใช้แล้ว) กรุณาลองใหม่');
    }
    accessToken = (await r.json()).access_token;
  } catch {
    return fail(502, 'ติดต่อ CPA Auth Gateway ไม่ได้');
  }
  if (!accessToken) return fail(401, 'ไม่ได้รับ access token จาก gateway');

  // 2) userinfo
  let info: any;
  try {
    const r = await fetch(`${cfg.base}/auth/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!r.ok) {
      console.error('CPA userinfo status', r.status);
      return fail(401, 'อ่านข้อมูลผู้ใช้จาก gateway ไม่สำเร็จ');
    }
    info = await r.json();
  } catch {
    return fail(502, 'ติดต่อ CPA Auth Gateway ไม่ได้');
  }

  const cid = typeof info?.cid === 'string' ? info.cid : '';
  if (!cid) {
    return fail(403, 'ไม่ได้รับเลขบัตรประชาชน (cid) — แอปนี้ต้องขอให้ผู้ดูแล gateway อนุมัติ scope cid');
  }
  // department เป็นค่าที่ไม่บังคับ
  const dept: string | undefined = info?.department?.departmentName;
  const name: string = info?.name || [info?.given_name, info?.family_name].filter(Boolean).join(' ') || info?.sub || 'cpa-user';
  const actor = `cpa:${name}`.slice(0, 64);

  // ผู้ดูแล = อยู่ใน .env, อยู่ในตารางที่เพิ่มผ่านเว็บ, หรือเป็นคนแรกที่เข้า (เมื่อ .env ไม่ได้ตั้งไว้และยังไม่มีผู้ดูแล)
  let first = false;
  try {
    let ok = await isAdminCid(cid);
    if (!ok && (first = await claimFirstAdmin(cid, name))) ok = true;
    if (!ok) return fail(403, 'ไม่พบสิทธิ์ผู้ดูแลระบบสำหรับบัญชีนี้ — ให้ผู้ดูแลเดิมเพิ่มเลขบัตรประชาชนของท่านในหน้า "จัดการผู้ดูแล"');
    await touchLogin(cid, name).catch(() => {});
  } catch (e) {
    console.error(e);
    return fail(500, 'ตรวจสอบสิทธิ์ผู้ดูแลไม่สำเร็จ (ฐานข้อมูล)');
  }

  await audit(actor, first ? 'login_cpa_first_admin' : 'login_cpa', dept ? `dept:${dept}`.slice(0, 64) : '-', req.headers.get('x-forwarded-for'));
  const res = NextResponse.json({ ok: true, name, department: dept ?? null });
  res.cookies.set(COOKIE, await createSession(actor, cid), sessionCookieOptions);
  return res;
}
