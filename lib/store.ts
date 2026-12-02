import fs from 'fs/promises';
import path from 'path';

// เก็บข้อมูลของระบบนี้เป็นไฟล์ JSON (ไม่สร้างตารางในฐานข้อมูล HOSxP)
export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');

// lock ต่อไฟล์ในระดับ process (เก็บบน globalThis กัน bundle ซ้ำ)
const g = globalThis as unknown as { __jsonLocks?: Map<string, Promise<unknown>> };
const locks = (g.__jsonLocks ??= new Map());

/**
 * อ่าน-แก้-เขียนไฟล์ JSON แบบ serialize ต่อไฟล์ และเขียนแบบ atomic (tmp + rename)
 * write=false = อ่านอย่างเดียว
 * หมายเหตุ: รองรับ process เดียว (ถ้ารันหลาย instance ให้ใช้ DATA_DIR เดียวกันไม่ได้อย่างปลอดภัย)
 */
export function updateJson<T, R>(
  file: string,
  def: T,
  fn: (data: T) => R | Promise<R>,
  write = true,
): Promise<R> {
  const prev = locks.get(file) ?? Promise.resolve();
  const run = prev
    .catch(() => {})
    .then(async () => {
      const p = path.join(DATA_DIR, file);
      let data: T;
      try {
        data = JSON.parse(await fs.readFile(p, 'utf8'));
      } catch (e: any) {
        if (e?.code !== 'ENOENT') throw e;
        data = structuredClone(def);
      }
      const result = await fn(data);
      if (write) {
        await fs.mkdir(DATA_DIR, { recursive: true });
        const tmp = `${p}.${process.pid}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
        await fs.rename(tmp, p);
      }
      return result;
    });
  locks.set(file, run);
  return run;
}

export const readJson = <T>(file: string, def: T) => updateJson(file, def, (d) => d, false);

export async function appendLine(file: string, line: string) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.appendFile(path.join(DATA_DIR, file), line + '\n', { mode: 0o600 });
}
