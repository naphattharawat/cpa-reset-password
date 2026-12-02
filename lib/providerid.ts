import { pool } from './db';
import { readJson, updateJson } from './store';

// doctor.force_provider_id_login: Y = บังคับ login ด้วย ProviderID, pk = doctor.code
// "ปิด" = เปลี่ยนทุกคนที่เป็น Y ให้เป็น N แล้วจำรายชื่อไว้ใน data/providerid-snapshot.json เพื่อ "คืนค่า" กลับเป็น Y
const FILE = 'providerid-snapshot.json';
type Snap = { at: string | null; by: string | null; codes: string[] };
const DEF: Snap = { at: null, by: null, codes: [] };

export type DoctorRef = { code: string; name: string | null };

async function namesOf(codes: string[]): Promise<DoctorRef[]> {
  if (!codes.length) return [];
  const r = await pool.query('SELECT code, name FROM doctor WHERE code = ANY($1::text[]) ORDER BY name', [codes]);
  const found = new Map<string, string | null>(r.rows.map((x: any) => [String(x.code), x.name]));
  return codes.map((c) => ({ code: c, name: found.get(c) ?? null }));
}

export async function getState() {
  const r = await pool.query(
    `SELECT code, name FROM doctor WHERE force_provider_id_login = 'Y' ORDER BY name`,
  );
  const snap = await readJson<Snap>(FILE, DEF);
  return {
    active: r.rows.map((x: any) => ({ code: String(x.code), name: x.name })) as DoctorRef[],
    snapshot: snap.codes.length ? { at: snap.at, by: snap.by, items: await namesOf(snap.codes) } : null,
  };
}

/**
 * เปิด/ปิดรายบุคคลจาก user (opduser.doctorcode → doctor.code)
 * คืน 'nodoctor' ถ้า user ไม่มี doctorcode หรือไม่พบแถวใน doctor
 */
export async function setUserProviderLogin(loginname: string, enabled: boolean): Promise<'ok' | 'nodoctor'> {
  const r = await pool.query('SELECT doctorcode FROM opduser WHERE loginname = $1 LIMIT 1', [loginname]);
  const code = r.rows[0]?.doctorcode ? String(r.rows[0].doctorcode) : '';
  if (!code) return 'nodoctor';
  const u = await pool.query('UPDATE doctor SET force_provider_id_login = $1 WHERE code = $2', [enabled ? 'Y' : 'N', code]);
  if (!u.rowCount) return 'nodoctor';
  // เปิดกลับเองแล้ว = ไม่ต้องรอคืนค่าจากรายการที่จำไว้อีก
  if (enabled) {
    await updateJson(FILE, DEF, (d: Snap) => {
      d.codes = d.codes.filter((c) => c !== code);
      if (!d.codes.length) { d.at = null; d.by = null; }
    });
  }
  return 'ok';
}

/** Y → N ทุกคน โดยบันทึกรายชื่อไว้ก่อน (รวมกับรายชื่อเดิมที่ยังไม่ได้คืนค่า) */
export async function disableAll(by: string): Promise<number> {
  const r = await pool.query(`SELECT code FROM doctor WHERE force_provider_id_login = 'Y'`);
  const codes = r.rows.map((x: any) => String(x.code));
  if (!codes.length) return 0;

  // เขียน snapshot ก่อนแก้ DB เสมอ ถ้า UPDATE พลาดก็ไม่เสียรายชื่อ
  await updateJson(FILE, DEF, (d: Snap) => {
    d.codes = Array.from(new Set([...d.codes, ...codes]));
    d.at = new Date().toISOString();
    d.by = by;
  });
  const u = await pool.query(
    `UPDATE doctor SET force_provider_id_login = 'N'
      WHERE force_provider_id_login = 'Y' AND code = ANY($1::text[])`,
    [codes],
  );
  return u.rowCount ?? 0;
}

/** คืนค่าให้คนที่เคยถูกเปลี่ยน (N → Y) แล้วล้าง snapshot */
export async function restoreAll(): Promise<number> {
  const snap = await readJson<Snap>(FILE, DEF);
  if (!snap.codes.length) return 0;
  const u = await pool.query(
    `UPDATE doctor SET force_provider_id_login = 'Y' WHERE code = ANY($1::text[])`,
    [snap.codes],
  );
  await updateJson(FILE, DEF, (d: Snap) => {
    d.codes = [];
    d.at = null;
    d.by = null;
  });
  return u.rowCount ?? 0;
}
