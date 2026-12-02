import { Pool } from 'pg';
import { appendLine } from './store';

// เชื่อมต่อ HOSxP (PostgreSQL) เท่านั้น — ไม่สร้างตารางใด ๆ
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
    connectionTimeoutMillis: 10000,
    // กัน firewall/proxy ตัด connection ที่ idle เงียบ ๆ แล้วคำสั่งถัดไปพังด้วย "Connection terminated unexpectedly"
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    idleTimeoutMillis: 10000,
  }));
pool.on('error', (e) => console.error('pg pool error:', e.message));

export function clientIp(req: Request): string | null {
  const xf = req.headers.get('x-forwarded-for');
  return (xf ? xf.split(',')[0].trim() : req.headers.get('x-real-ip')) || null;
}

const clean = (s: unknown, n = 64) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);

/** เลข cid แบบปิดบัง ใช้ใน audit เท่านั้น */
export const maskCid = (cid: string) => `***${cid.slice(-4)}`;

/**
 * บันทึก audit เป็นไฟล์รายวัน data/audit-YYYY-MM-DD.log (หนึ่งบรรทัดต่อหนึ่ง JSON)
 * ห้ามใส่รหัสผ่าน, token, ลิงก์ หรือ secret ใน target/detail
 */
export async function audit(
  actor: string,
  action: string,
  target: string,
  ip?: string | null,
  detail?: Record<string, unknown>,
) {
  try {
    const now = new Date();
    const day = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
    await appendLine(
      `audit-${day}.log`,
      JSON.stringify({ at: now.toISOString(), actor: clean(actor), action: clean(action, 40), target: clean(target, 128), ip: ip ?? null, ...detail }),
    );
  } catch (e) {
    console.error('audit failed', e);
  }
}
