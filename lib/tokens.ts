import crypto from 'crypto';
import { redis, rkey } from './redis';

// token เก็บใน Redis: key = <prefix>token:<sha256(token)>  (TTL = อายุลิงก์ จึงหมดอายุ/ถูกลบเองอัตโนมัติ)
//                     key = <prefix>user:<loginname>      (ชี้ไปที่ token ล่าสุดของ user เพื่อยกเลิกลิงก์เก่า)
type Val = { loginname: string; createdBy: string; expiresAt: number };

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const tkey = (token: string) => rkey('token', sha(token));

export function baseUrl(): string {
  return (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function ttlHours(): number {
  const n = Number(process.env.LINK_TTL_HOURS || 24);
  return n > 0 ? n : 24;
}

/** สร้างลิงก์ใช้ครั้งเดียว — ลิงก์เก่าที่ยังไม่ใช้ของ user เดียวกันจะถูกยกเลิก */
export async function createToken(loginname: string, createdBy: string) {
  const r = redis();
  const token = crypto.randomBytes(32).toString('base64url');
  const hours = ttlHours();
  const ttlSec = Math.round(hours * 3600);
  const ukey = rkey('user', loginname);

  const oldHash = await r.get(ukey);
  const val: Val = { loginname, createdBy, expiresAt: Date.now() + ttlSec * 1000 };
  const m = r.multi();
  if (oldHash) m.del(rkey('token', oldHash));
  m.set(tkey(token), JSON.stringify(val), 'EX', ttlSec);
  m.set(ukey, sha(token), 'EX', ttlSec);
  const results = await m.exec();
  // multi().exec() ไม่ throw เมื่อคำสั่งใดคำสั่งหนึ่งพลาด ต้องเช็กเอง
  const bad = results?.find(([e]) => e);
  if (!results || bad) throw bad?.[0] ?? new Error('redis multi failed');
  return { url: `${baseUrl()}/reset/${token}`, hours };
}

/** ตรวจ token โดยไม่ใช้งานมัน (สำหรับแสดงหน้าฟอร์ม) */
export async function peekToken(token: string): Promise<{ loginname: string } | null> {
  const raw = await redis().get(tkey(token));
  if (!raw) return null;
  return { loginname: (JSON.parse(raw) as Val).loginname };
}

/** ใช้ token แบบ atomic ด้วย GETDEL: ใครเรียกก่อนได้ค่า คนอื่นได้ null — คืน {loginname, restore} */
export async function consumeToken(token: string): Promise<string | null> {
  const raw = await redis().getdel(tkey(token));
  if (!raw) return null;
  const v = JSON.parse(raw) as Val;
  pending.set(token, raw);
  setTimeout(() => pending.delete(token), 60_000).unref?.();
  return v.loginname;
}

// เก็บค่าที่เพิ่งใช้ไว้ชั่วคราว เผื่อต้องคืนสิทธิ์ถ้าเปลี่ยนรหัสไม่สำเร็จ
const pending = new Map<string, string>();

/** คืนสิทธิ์ token (กรณีเปลี่ยนรหัสไม่สำเร็จ) ด้วยเวลาหมดอายุเดิม */
export async function releaseToken(token: string) {
  const raw = pending.get(token);
  pending.delete(token);
  if (!raw) return;
  const left = (JSON.parse(raw) as Val).expiresAt - Date.now();
  if (left > 0) await redis().set(tkey(token), raw, 'PX', left);
}
