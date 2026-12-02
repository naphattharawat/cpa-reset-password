import mysql from 'mysql2/promise';
import { appendLine } from './store';

// เชื่อมต่อ HOSxP เท่านั้น: SELECT opduser และ UPDATE opduser/officer — ไม่สร้างตารางใด ๆ
const g = globalThis as unknown as { __hosxpPool?: mysql.Pool };

export const pool: mysql.Pool =
  g.__hosxpPool ??
  (g.__hosxpPool = mysql.createPool({
    host: process.env.HOSXP_DB_HOST || '127.0.0.1',
    port: Number(process.env.HOSXP_DB_PORT || 3306),
    user: process.env.HOSXP_DB_USER,
    password: process.env.HOSXP_DB_PASSWORD,
    database: process.env.HOSXP_DB_NAME || 'hosxp',
    charset: process.env.HOSXP_DB_CHARSET || 'utf8mb4',
    connectionLimit: 5,
    waitForConnections: true,
  }));

/** บันทึก audit เป็นไฟล์ data/audit.log (หนึ่งบรรทัดต่อหนึ่ง JSON) */
export async function audit(actor: string, action: string, loginname: string, ip?: string | null) {
  try {
    await appendLine('audit.log', JSON.stringify({ at: new Date().toISOString(), actor, action, loginname, ip: ip ?? null }));
  } catch (e) {
    console.error('audit failed', e);
  }
}
