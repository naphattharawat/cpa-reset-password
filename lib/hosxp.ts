import crypto from 'crypto';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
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

/** ค้นหาจาก loginname หรือชื่อ-สกุล (opduser.name) */
export async function searchUsers(q: string): Promise<HosxpUser[]> {
  const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT loginname, name, groupname, entryposition, account_disable
       FROM opduser
      WHERE loginname LIKE ? OR name LIKE ?
      ORDER BY (loginname = ?) DESC, name
      LIMIT 50`,
    [like, like, q],
  );
  return rows as unknown as HosxpUser[];
}

export async function userExists(loginname: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM opduser WHERE loginname = ? LIMIT 1',
    [loginname],
  );
  return rows.length > 0;
}

/** อัปเดตทั้ง opduser.passweb และ officer.officer_login_password_md5 (MD5 ตัวพิมพ์ใหญ่) ใน transaction เดียว */
export async function setPassword(loginname: string, newPassword: string): Promise<boolean> {
  const hash = hashPassword(newPassword);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query<ResultSetHeader>('UPDATE opduser SET passweb = ? WHERE loginname = ?', [hash, loginname]);
    await conn.query<ResultSetHeader>(
      'UPDATE officer SET officer_login_password_md5 = ? WHERE officer_login_name = ?',
      [hash, loginname],
    );
    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
