import crypto from 'crypto';
import { pool } from './db';

export type HosxpUser = {
  loginname: string;
  name: string | null;
  groupname: string | null;
  entryposition: string | null;
  account_disable: string | null;
};

function hashPassword(pw: string): string {
  const mode = (process.env.HOSXP_PASSWORD_HASH || 'md5').toLowerCase();
  if (mode === 'plain') return pw;
  return crypto.createHash('md5').update(pw, 'utf8').digest('hex').toUpperCase();
}

/** ค้นหาจาก loginname หรือชื่อ-สกุล (opduser.name) — ไม่สนตัวพิมพ์เล็ก/ใหญ่ */
export async function searchUsers(q: string): Promise<HosxpUser[]> {
  const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
  const r = await pool.query(
    `SELECT loginname, name, groupname, entryposition, account_disable
       FROM opduser
      WHERE loginname ILIKE $1 OR name ILIKE $1
      ORDER BY (loginname = $2) DESC, name
      LIMIT 50`,
    [like, q],
  );
  return r.rows as HosxpUser[];
}

export async function userExists(loginname: string): Promise<boolean> {
  const r = await pool.query('SELECT 1 FROM opduser WHERE loginname = $1 LIMIT 1', [loginname]);
  return (r.rowCount ?? 0) > 0;
}

/** อัปเดตทั้ง opduser.passweb และ officer.officer_login_password_md5 (MD5 ตัวพิมพ์ใหญ่) ใน transaction เดียว */
export async function setPassword(loginname: string, newPassword: string): Promise<boolean> {
  const hash = hashPassword(newPassword);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE opduser SET passweb = $1 WHERE loginname = $2', [hash, loginname]);
    await client.query('UPDATE officer SET officer_login_password_md5 = $1 WHERE officer_login_name = $2', [hash, loginname]);
    await client.query('COMMIT');
    return true;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
