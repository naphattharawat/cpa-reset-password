import { Pool } from 'pg';
import { appendLine } from './store';

// เชื่อมต่อ HOSxP (PostgreSQL) เท่านั้น: SELECT opduser และ UPDATE opduser/officer — ไม่สร้างตารางใด ๆ
const g = globalThis as unknown as { __hosxpPool?: Pool };

export const pool: Pool =
  g.__hosxpPool ??
  (g.__hosxpPool = new Pool({
    host: process.env.HOSXP_DB_HOST || '127.0.0.1',
    port: Number(process.env.HOSXP_DB_PORT || 5432),
    user: process.env.HOSXP_DB_USER,
    password: process.env.HOSXP_DB_PASSWORD,
    database: process.env.HOSXP_DB_NAME || 'hosxp',
    // ถ้าตาราง opduser/officer ไม่ได้อยู่ใน schema public ให้ตั้ง HOSXP_DB_SCHEMA
    options: process.env.HOSXP_DB_SCHEMA ? `-c search_path=${process.env.HOSXP_DB_SCHEMA}` : undefined,
    ssl: process.env.HOSXP_DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    max: 5,
    connectionTimeoutMillis: 8000,
  }));
pool.on('error', (e) => console.error('pg pool error:', e.message));

/** บันทึก audit เป็นไฟล์ data/audit.log (หนึ่งบรรทัดต่อหนึ่ง JSON) */
export async function audit(actor: string, action: string, loginname: string, ip?: string | null) {
  try {
    await appendLine('audit.log', JSON.stringify({ at: new Date().toISOString(), actor, action, loginname, ip: ip ?? null }));
  } catch (e) {
    console.error('audit failed', e);
  }
}
