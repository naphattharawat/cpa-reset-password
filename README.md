# HOSxP Reset Password

เว็บสำหรับ admin รีเซ็ตรหัสผ่านผู้ใช้ HOSxP (Next.js 14 App Router)

- ค้นหาผู้ใช้จาก `opduser` ด้วย user (loginname) หรือชื่อ-สกุล
- **ตั้งรหัสผ่านใหม่ให้ทันที** หรือ **สร้างลิงก์ใช้ครั้งเดียว** ให้ user ตั้งรหัสเอง
- บังคับ password policy ทั้งฝั่งหน้าเว็บและฝั่งเซิร์ฟเวอร์
- Admin เข้าระบบด้วย CPA Auth Gateway (OAuth 2.0 + PKCE) หรือบัญชี admin ภายใน
- จัดการรายชื่อผู้ดูแลผ่านหน้าเว็บได้

## สิ่งที่ระบบแตะใน HOSxP

ระบบ **ไม่สร้างตาราง** ใน HOSxP และใช้เพียงคำสั่งเหล่านี้

| ตาราง | คำสั่ง | คอลัมน์ |
|---|---|---|
| `opduser` | `SELECT` | `loginname, name, groupname, entryposition, account_disable` |
| `opduser` | `UPDATE` | `passweb` |
| `officer` | `UPDATE` | `officer_login_password_md5` (เชื่อมด้วย `officer_login_name = loginname`) |

รหัสผ่านถูกเขียนเป็น **MD5 ตัวพิมพ์ใหญ่** ทั้งสองตาราง (อัปเดตใน transaction เดียวกัน)

DB user ที่ใช้ควรมีสิทธิ์เท่านี้:

```sql
GRANT SELECT, UPDATE ON opduser TO hosxp_reset;
GRANT UPDATE ON officer TO hosxp_reset;
```

> ควรทดลองกับ user ทดสอบก่อนว่าเปลี่ยนรหัสแล้ว login HOSxP ได้จริง

## ที่เก็บข้อมูลของระบบนี้

| ข้อมูล | ที่เก็บ |
|---|---|
| token ลิงก์ one-time | **Redis** (ต้อง 6.2 ขึ้นไป เพราะใช้ `GETDEL`) เก็บเฉพาะ SHA-256 ของ token พร้อม TTL |
| รายชื่อผู้ดูแล | `data/admins.json` |
| audit log | `data/audit.log` (หนึ่งบรรทัดต่อหนึ่ง JSON) |

โฟลเดอร์ `data/` ต้องเขียนได้โดย user ที่รันแอป และควรสำรองข้อมูลไว้
ที่เก็บแบบไฟล์รองรับการรัน **instance เดียว**

## ติดตั้ง

ต้องการ Node.js 18.18 ขึ้นไป, Redis 6.2 ขึ้นไป และเครือข่ายที่เข้าถึงฐานข้อมูล HOSxP ได้

```bash
git clone https://github.com/naphattharawat/cpa-reset-password.git
cd cpa-reset-password
npm install
cp .env.example .env.local     # แล้วแก้ค่าตามด้านล่าง
npm run build
npm start                      # พอร์ต 3000 (เปลี่ยนด้วย: npm start -- -p 4000)
```

โหมดพัฒนา: `npm run dev`

> ค่า `BASE_URL` และ `CPA_AUTH_ENABLED` ถูกอ่านตอน **build** ถ้าแก้สองค่านี้ต้อง `npm run build` ใหม่

## ตั้งค่า `.env.local`

| ตัวแปร | ความหมาย |
|---|---|
| `BASE_URL` | URL สาธารณะของระบบ รวม path ถ้ารันใต้ sub-path เช่น `https://hosp.local/reset-password` ใช้เป็น basePath ของ Next.js และเป็นฐานของลิงก์ one-time |
| `HOSXP_DB_HOST` `HOSXP_DB_PORT` `HOSXP_DB_USER` `HOSXP_DB_PASSWORD` `HOSXP_DB_NAME` `HOSXP_DB_SCHEMA` `HOSXP_DB_SSL` | การเชื่อมต่อ HOSxP (PostgreSQL, พอร์ตเริ่มต้น 5432) |
| `HOSXP_PASSWORD_HASH` | `md5` (ค่าเริ่มต้น, ตัวพิมพ์ใหญ่) หรือ `plain` |
| `REDIS_URL` | เช่น `redis://127.0.0.1:6379` (มีรหัสผ่าน: `redis://:password@host:6379`) |
| `REDIS_PREFIX` | prefix ของ key (ค่าเริ่มต้น `hosxp-reset:`) |
| `DATA_DIR` | โฟลเดอร์เก็บ `admins.json` และ `audit.log` (ค่าเริ่มต้น `./data`) |
| `SESSION_SECRET` | สตริงสุ่มยาว ๆ ใช้เซ็น session และเข้ารหัส state ของ CPA **ต้องเปลี่ยน** |
| `LINK_TTL_HOURS` | อายุลิงก์ one-time (ค่าเริ่มต้น 24 ชั่วโมง) |
| `ADMIN_USERNAME` `ADMIN_PASSWORD` | บัญชี admin ภายใน (ลบสองค่านี้ออกเพื่อปิดการ login แบบนี้) |

### CPA Auth Gateway

| ตัวแปร | ความหมาย |
|---|---|
| `CPA_AUTH_ENABLED` | `true` เพื่อเปิดปุ่ม SSO ในหน้า login |
| `CPA_AUTH_BASE_URL` | ค่าเริ่มต้น `https://m.cpa.moph.go.th` |
| `CPA_AUTH_CLIENT_ID` / `CPA_AUTH_CLIENT_SECRET` | secret ว่างได้ถ้าเป็น public client |
| `CPA_AUTH_SCOPE` | ค่าเริ่มต้น `openid profile cid department` |
| `CPA_AUTH_REDIRECT_URI` | ต้องตรงกับที่ลงทะเบียนทุกตัวอักษร ถ้าไม่ตั้งใช้ `BASE_URL/auth/callback` |
| `CPA_ADMIN_CIDS` | เลขบัตรประชาชนของผู้ดูแลหลัก คั่นด้วย `,` |

สิ่งที่ต้องขอผู้ดูแล gateway:
1. ลงทะเบียน `redirect_uri` ของโดเมนจริง
2. เปิดสิทธิ์ provider ที่ใช้ (ProviderID, ThaID, MyMOPH, รหัสเจ้าหน้าที่)
3. อนุมัติ scope `cid` และ `department` ให้แอปนี้ (ถ้าไม่ได้ `cid` จะ login ไม่ได้)

### ใครเป็นผู้ดูแลได้

หลัง login ผ่าน CPA ระบบเอา `cid` ไปตรวจตามลำดับ:

1. อยู่ใน `CPA_ADMIN_CIDS` → เข้าได้เสมอ (ลบผ่านเว็บไม่ได้)
2. อยู่ใน `data/admins.json` (เพิ่มจากหน้า **จัดการผู้ดูแล**)
3. ถ้า `CPA_ADMIN_CIDS` ว่าง **และ** ยังไม่มีผู้ดูแลเลย → คนแรกที่ login สำเร็จจะได้เป็นผู้ดูแลอัตโนมัติ
4. นอกนั้นได้ 403

> **production ควรตั้ง `CPA_ADMIN_CIDS` ไว้เสมอ** ไม่เช่นนั้นใครก็ตามที่มีบัญชี CPA และเข้าหน้า login ได้ก่อนจะกลายเป็นผู้ดูแลคนแรก

## วิธีใช้งาน

### Admin
1. เปิด `BASE_URL` แล้วเข้าสู่ระบบ (ปุ่ม CPA SSO หรือบัญชีภายใน)
2. พิมพ์ user หรือชื่อ-สกุลอย่างน้อย 2 ตัวอักษร แล้วกด **ค้นหา**
3. เลือกอย่างใดอย่างหนึ่ง
   - **ตั้งรหัสผ่านใหม่** — พิมพ์เอง หรือกด **สุ่ม** แล้วกดบันทึก รหัสมีผลทันที
   - **สร้างลิงก์ one-time** — คัดลอกลิงก์ส่งให้ user ลิงก์จะแสดงครั้งเดียว และการสร้างลิงก์ใหม่จะยกเลิกลิงก์เก่าของ user นั้น
4. เพิ่ม/ลบผู้ดูแลที่เมนู **จัดการผู้ดูแล** (`/admins`)

### ผู้ใช้ (ผ่านลิงก์)
เปิดลิงก์ที่ admin ส่งให้ → ตั้งรหัสผ่านใหม่ตามเงื่อนไข → กดบันทึก ลิงก์ใช้ได้ครั้งเดียวและหมดอายุตาม `LINK_TTL_HOURS`

## Password policy

ปรับได้ที่ [lib/policy.ts](lib/policy.ts) ไฟล์เดียว (ใช้ทั้งหน้าเว็บและเซิร์ฟเวอร์)

- ยาว 8–32 ตัวอักษร
- มีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และอักขระพิเศษ
- ไม่มีช่องว่าง ใช้เฉพาะอักขระ ASCII
- ห้ามมี user อยู่ในรหัสผ่าน

## Endpoints

| Path | วิธี | ใครเรียกได้ |
|---|---|---|
| `/login`, `/auth/callback` | หน้าเว็บ | สาธารณะ |
| `/reset/[token]`, `/api/reset/[token]` | หน้าเว็บ / GET, POST | สาธารณะ (ต้องมี token) |
| `/auth/cpa/login-url`, `/auth/cpa/exchange` | GET / POST | สาธารณะ |
| `/`, `/admins` | หน้าเว็บ | admin |
| `/api/users`, `/api/users/[loginname]/password`, `/api/users/[loginname]/link` | GET / POST | admin |
| `/api/admins`, `/api/admins/[cid]` | GET, POST / DELETE | admin |

## Deploy หลัง reverse proxy / sub-path

ตั้ง `BASE_URL` ให้ตรงกับ URL ภายนอกจริง เช่น `https://hosp.local/reset-password` แล้ว build ใหม่ proxy ส่งต่อทั้ง path นั้นมาที่แอปโดยไม่ตัด prefix ออก ตัวอย่าง nginx

```nginx
location /reset-password/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

ใช้ HTTPS ใน production (ถ้า `BASE_URL` ขึ้นต้นด้วย `https://` cookie จะถูกตั้งเป็น `Secure`)

## ข้อควรระวัง

- ยังไม่มี rate limit ที่หน้า login และหน้าใช้ลิงก์ ถ้าเปิดให้เข้าจากนอกเครือข่ายควรเพิ่มที่ reverse proxy
- ส่งลิงก์ one-time ให้ user ผ่านช่องทางที่ปลอดภัย ใครได้ลิงก์ก่อนจะตั้งรหัสได้ก่อน
- อย่า commit ไฟล์ `.env*` และโฟลเดอร์ `data/` (อยู่ใน `.gitignore` แล้ว)

## รันด้วย pm2 (พอร์ต 3011)

```bash
npm run build
pm2 start ecosystem.config.js
pm2 save
```

ค่าในไฟล์ `.env.local` จะถูกโหลดอัตโนมัติ ถ้าแก้ `.env.local` ให้ `pm2 restart hosxp-reset-password` และถ้าแก้ `BASE_URL` หรือ `CPA_AUTH_ENABLED` ต้อง `npm run build` ใหม่ก่อน ตั้ง proxy (nginx) ให้ชี้มาที่ `http://127.0.0.1:3011`

## เมนูในระบบ

1. **เปลี่ยนรหัสผ่าน HOSxP** (`/`) — ตั้งรหัสใหม่หรือสร้างลิงก์ one-time
2. **เปลี่ยนการ login ProviderID** (`/providerid`) — ดูรายชื่อ `doctor` ที่ `force_provider_id_login = 'Y'` แล้วกดเปลี่ยนทั้งหมดเป็น `'N'` ระบบจะจำรายชื่อ (`doctor.code`) ไว้ใน `data/providerid-snapshot.json` แล้วกด **คืนค่า** เพื่อเปลี่ยนกลับเป็น `'Y'` เฉพาะคนเหล่านั้น
3. **จัดการผู้ดูแล** (`/admins`)

ในหน้าเมนูที่ 1 มีปุ่มเปิด/ปิดการบังคับ ProviderID รายบุคคลด้วย (เชื่อม `opduser.doctorcode` → `doctor.code`; user ที่ไม่มี doctorcode จะแสดง "—")

เมนูที่ 2 ต้องให้ DB user มีสิทธิ์ `SELECT, UPDATE` บนตาราง `doctor` (`GRANT SELECT, UPDATE ON doctor TO hosxp_reset;`) ถ้าเปลี่ยนเป็น N แล้วยังไม่ได้คืนค่า การกดเปลี่ยนซ้ำจะรวมรายชื่อใหม่เข้ากับรายชื่อเดิม
