import { readJson, updateJson } from './store';

const FILE = 'admins.json';
type Rec = { cid: string; name: string | null; addedBy: string; addedAt: string; lastLogin: string | null };
type Data = { admins: Rec[] };
const DEF: Data = { admins: [] };

export type AdminRow = {
  cid: string;
  name: string | null;
  added_by: string;
  added_at: string;
  last_login: string | null;
  source: 'env' | 'web';
};

export const isCid = (s: string) => /^\d{13}$/.test(s);

/** ผู้ดูแลที่กำหนดใน .env (CPA_ADMIN_CIDS) — ลบผ่านเว็บไม่ได้ */
export function envCids(): Set<string> {
  return new Set(
    (process.env.CPA_ADMIN_CIDS || '')
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export async function isAdminCid(cid: string): Promise<boolean> {
  if (envCids().has(cid)) return true;
  const d = await readJson<Data>(FILE, DEF);
  return d.admins.some((a) => a.cid === cid);
}

/**
 * คนแรกที่ login สำเร็จจะได้เป็นผู้ดูแล — ใช้ได้เฉพาะเมื่อ .env ไม่ได้ตั้ง CPA_ADMIN_CIDS
 * และไฟล์ยังไม่มีผู้ดูแล (ตรวจและเขียนภายใน lock เดียว กันสองคนเข้าพร้อมกัน)
 */
export async function claimFirstAdmin(cid: string, name: string): Promise<boolean> {
  if (envCids().size > 0) return false;
  return updateJson(FILE, DEF, (d: Data) => {
    if (d.admins.length > 0) return false;
    d.admins.push({ cid, name: name || null, addedBy: 'first-login', addedAt: new Date().toISOString(), lastLogin: null });
    return true;
  });
}

export async function touchLogin(cid: string, name: string) {
  await updateJson(FILE, DEF, (d: Data) => {
    const a = d.admins.find((x) => x.cid === cid);
    if (a) {
      a.lastLogin = new Date().toISOString();
      if (name) a.name = name;
    }
  });
}

export async function listAdmins(): Promise<AdminRow[]> {
  const d = await readJson<Data>(FILE, DEF);
  const env = envCids();
  const web = new Map(d.admins.map((a) => [a.cid, a]));
  const rows: AdminRow[] = [];
  for (const cid of env) {
    const a = web.get(cid);
    rows.push({ cid, name: a?.name ?? null, added_by: '.env', added_at: a?.addedAt ?? '', last_login: a?.lastLogin ?? null, source: 'env' });
  }
  for (const a of d.admins) {
    if (env.has(a.cid)) continue;
    rows.push({ cid: a.cid, name: a.name, added_by: a.addedBy, added_at: a.addedAt, last_login: a.lastLogin, source: 'web' });
  }
  return rows;
}

export async function addAdmin(cid: string, name: string, by: string): Promise<boolean> {
  return updateJson(FILE, DEF, (d: Data) => {
    if (d.admins.some((a) => a.cid === cid)) return false;
    d.admins.push({ cid, name: name || null, addedBy: by, addedAt: new Date().toISOString(), lastLogin: null });
    return true;
  });
}

export async function removeAdmin(cid: string): Promise<boolean> {
  return updateJson(FILE, DEF, (d: Data) => {
    const n = d.admins.length;
    d.admins = d.admins.filter((a) => a.cid !== cid);
    return d.admins.length < n;
  });
}
