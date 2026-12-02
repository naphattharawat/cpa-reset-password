'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
import { AdminNav } from './AdminNav';
import { generatePassword, validatePassword } from '@/lib/policy';
import { PolicyList } from './PolicyList';

type U = {
  loginname: string;
  name: string | null;
  groupname: string | null;
  entryposition: string | null;
  account_disable: string | null;
  doctorcode: string | null;
  provider_login: string | null;
};
type Dlg = { kind: 'pw' | 'link'; user: U } | null;

export default function AdminPage() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<U[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState<Dlg>(null);

  async function toggleProvider(u: U) {
    const next = u.provider_login !== 'Y';
    if (!confirm(`${next ? 'เปิด' : 'ปิด'}การบังคับ login ด้วย ProviderID ของ ${u.loginname} (${u.name || '-'}) ?`)) return;
    setErr('');
    const r = await api(`/api/users/${encodeURIComponent(u.loginname)}/providerid`, { method: 'POST', json: { enabled: next } });
    if (r.ok) setUsers((l) => l && l.map((x) => (x.loginname === u.loginname ? { ...x, provider_login: next ? 'Y' : 'N' } : x)));
    else setErr(r.data.error || 'บันทึกไม่สำเร็จ');
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await api<{ users: U[] }>(`/api/users?q=${encodeURIComponent(q.trim())}`);
    if (r.ok) setUsers(r.data.users);
    else {
      setUsers(null);
      setErr(r.data.error || 'ค้นหาไม่สำเร็จ');
    }
    setBusy(false);
  }

  return (
    <div className="wrap">
      <AdminNav />
      <div className="top">
        <div>
          <h1>เปลี่ยนรหัสผ่าน HOSxP</h1>
          <div className="muted">ค้นหาด้วย user (loginname) หรือชื่อ-สกุล</div>
        </div>
      </div>

      <form className="card" onSubmit={search}>
        <div className="row">
          <input type="text" placeholder="เช่น somchai หรือ สมชาย ใจดี" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <button className="primary" disabled={busy || q.trim().length < 2}>{busy ? 'กำลังค้นหา…' : 'ค้นหา'}</button>
        </div>
        {err && <div className="err">{err}</div>}

        {users && (
          users.length === 0 ? (
            <div className="muted" style={{ marginTop: 16 }}>ไม่พบผู้ใช้</div>
          ) : (
            <table>
              <thead>
                <tr><th>User</th><th>ชื่อ-สกุล</th><th>กลุ่ม / ตำแหน่ง</th><th>บังคับ ProviderID</th><th></th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.loginname}>
                    <td><b>{u.loginname}</b> {u.account_disable === 'Y' && <span className="tag off">ปิดใช้งาน</span>}</td>
                    <td>{u.name}</td>
                    <td className="muted">{[u.groupname, u.entryposition].filter(Boolean).join(' / ')}</td>
                    <td>
                      {u.provider_login === null ? (
                        <span className="muted" title="user นี้ไม่ได้ผูกกับ doctor">—</span>
                      ) : (
                        <>
                          <span className={u.provider_login === 'Y' ? 'tag on' : 'tag'}>{u.provider_login === 'Y' ? 'เปิด (Y)' : 'ปิด (N)'}</span>{' '}
                          <button type="button" onClick={() => toggleProvider(u)}>{u.provider_login === 'Y' ? 'ปิด' : 'เปิด'}</button>
                        </>
                      )}
                    </td>
                    <td className="act">
                      <button onClick={() => setDlg({ kind: 'pw', user: u })}>ตั้งรหัสผ่านใหม่</button>
                      <button onClick={() => setDlg({ kind: 'link', user: u })}>สร้างลิงก์ one-time</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </form>

      {dlg?.kind === 'pw' && <SetPasswordDialog user={dlg.user} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'link' && <LinkDialog user={dlg.user} onClose={() => setDlg(null)} />}
    </div>
  );
}

function SetPasswordDialog({ user, onClose }: { user: U; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = validatePassword(pw, user.loginname).length === 0;

  async function save() {
    setBusy(true);
    setErr('');
    const r = await api(`/api/users/${encodeURIComponent(user.loginname)}/password`, { method: 'POST', json: { password: pw } });
    if (r.ok) setDone(true);
    else setErr([r.data.error, ...(r.data.problems || [])].filter(Boolean).join(' — '));
    setBusy(false);
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <h2>ตั้งรหัสผ่านใหม่: {user.loginname}</h2>
        <div className="muted">{user.name}</div>
        {done ? (
          <>
            <div className="okmsg">เปลี่ยนรหัสผ่านเรียบร้อย</div>
            {show && <div className="linkbox" style={{ marginTop: 10 }}>{pw}</div>}
            <div className="actions"><button onClick={onClose}>ปิด</button></div>
          </>
        ) : (
          <>
            <label htmlFor="np">รหัสผ่านใหม่</label>
            <div className="pwrow">
              <input id="np" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? 'ซ่อน' : 'แสดง'}</button>
              <button type="button" onClick={() => { setPw(generatePassword()); setShow(true); }}>สุ่ม</button>
            </div>
            <PolicyList password={pw} loginname={user.loginname} />
            {err && <div className="err">{err}</div>}
            <div className="actions">
              <button onClick={onClose}>ยกเลิก</button>
              <button className="primary" disabled={!valid || busy} onClick={save}>บันทึก</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function LinkDialog({ user, onClose }: { user: U; onClose: () => void }) {
  const [link, setLink] = useState<{ url: string; hours: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function create() {
    setBusy(true);
    setErr('');
    const r = await api<{ url: string; hours: number }>(`/api/users/${encodeURIComponent(user.loginname)}/link`, { method: 'POST' });
    if (r.ok) setLink(r.data);
    else setErr(r.data.error || 'สร้างลิงก์ไม่สำเร็จ');
    setBusy(false);
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      setErr('คัดลอกอัตโนมัติไม่ได้ กรุณาเลือกข้อความแล้วคัดลอกเอง');
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <h2>ลิงก์ตั้งรหัสผ่าน (ใช้ครั้งเดียว): {user.loginname}</h2>
        <div className="muted">{user.name}</div>
        {!link ? (
          <>
            <p className="muted">ระบบจะสร้างลิงก์ใหม่ให้ user ตั้งรหัสผ่านเอง (ลิงก์เก่าที่ยังไม่ถูกใช้ของ user นี้จะถูกยกเลิก)</p>
            {err && <div className="err">{err}</div>}
            <div className="actions">
              <button onClick={onClose}>ยกเลิก</button>
              <button className="primary" disabled={busy} onClick={create}>สร้างลิงก์</button>
            </div>
          </>
        ) : (
          <>
            <div className="linkbox" style={{ marginTop: 12 }}>{link.url}</div>
            <p className="muted">ใช้ได้ครั้งเดียว หมดอายุใน {link.hours} ชั่วโมง — ส่งให้ user ผ่านช่องทางที่ปลอดภัย ลิงก์นี้จะไม่แสดงอีก</p>
            {err && <div className="err">{err}</div>}
            <div className="actions">
              <button onClick={copy}>{copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกลิงก์'}</button>
              <button className="primary" onClick={onClose}>ปิด</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
