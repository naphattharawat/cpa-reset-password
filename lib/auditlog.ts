import fs from 'fs/promises';
import path from 'path';
import { DATA_DIR } from './store';

export type AuditEntry = {
  at: string;
  actor: string;
  action: string;
  target: string;
  ip: string | null;
  result?: string;
  reason?: string;
  [k: string]: unknown;
};

/** อ่านรายการล่าสุด (ใหม่ → เก่า) จากไฟล์รายวัน audit-YYYY-MM-DD.log ย้อนหลังสูงสุด 31 ไฟล์ */
export async function readRecent(limit = 300): Promise<AuditEntry[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(DATA_DIR)).filter((f) => /^audit-\d{4}-\d{2}-\d{2}\.log$/.test(f));
  } catch (e: any) {
    if (e?.code === 'ENOENT') return [];
    throw e;
  }
  files.sort().reverse();
  const out: AuditEntry[] = [];
  for (const f of files.slice(0, 31)) {
    const lines = (await fs.readFile(path.join(DATA_DIR, f), 'utf8')).split('\n').filter(Boolean).reverse();
    for (const l of lines) {
      try {
        out.push(JSON.parse(l));
      } catch {}
      if (out.length >= limit) return out;
    }
  }
  return out;
}
