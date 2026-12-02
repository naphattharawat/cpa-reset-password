'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, BASE } from '@/lib/client';

type A = { cid: string; name: string | null; added_by: string; added_at: string; last_login: string | null; source: 'env' | 'web' };

const fmt = (c: string) => c.replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, '$1-$2-$3-$4-$5');
const dt = (s: string | null) => (s ? new Date(s).toLocaleString('th-TH') : '—');

export default function AdminsPage() {
  const [list, setList] = useState<A[]>([]);
  const [cid, setCid] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ admins: A[] }>('/api/admins');
    if (r.ok) setList(r.data.admins);
    else setErr(r.data.error || 'โหลดรายชื่อไม่สำเร็จ');
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    const r = await api('/api/admins', { method: 'POST', json: { cid, name } });
    if (r.ok) { setCid(''); setName(''); setMsg('เพิ่มผู้ดูแลแล้ว'); await load(); }
    else setErr(r.data.error || 'เพิ่มไม่สำเร็จ');
    setBusy(false);
  }

  async function remove(a: A) {
    if (!confirm(`ลบผู้ดูแล ${a.name || fmt(a.cid)} ?`)) return;
    setErr(''); setMsg('');
    const r = await api(`/api/admins/${a.cid}`, { method: 'DELETE' });
    if (r.ok) { setMsg('ลบแล้ว'); await load(); } else setErr(r.data.error || 'ลบไม่สำเร็จ');
  }

  return (
    <div className="wrap">
      <div className="top">
        <div>
          <h1>จัดการผู้ดูแลระบบ</h1>
          <div className="muted">ผู้ที่เข้าสู่ระบบด้วย CPA SSO แล้วมีเลขบัตรประชาชนตรงกับรายชื่อนี้จะเข้าใช้งานได้</div>
        </div>
        <a href={`${BASE}/`}><button type="button">← กลับหน้าหลัก</button></a>
      </div>

      <form className="card" onSubmit={add}>
        <h2>เพิ่มผู้ดูแล</h2>
        <div className="row">
          <input type="text" inputMode="numeric" placeholder="เลขบัตรประชาชน 13 หลัก" maxLength={17} value={cid} onChange={(e) => setCid(e.target.value)} />
          <input type="text" placeholder="ชื่อ-สกุล (ไม่บังคับ)" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="primary" disabled={busy || cid.replace(/[\s-]/g, '').length !== 13}>เพิ่ม</button>
        </div>
        {err && <div className="err">{err}</div>}
        {msg && <div className="okmsg">{msg}</div>}
      </form>

      <div className="card" style={{ marginTop: 16 }}>
        <table style={{ marginTop: 0 }}>
          <thead><tr><th>เลขบัตรประชาชน</th><th>ชื่อ</th><th>เพิ่มโดย</th><th>เข้าระบบล่าสุด</th><th></th></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.cid}>
                <td>{fmt(a.cid)} {a.source === 'env' && <span className="tag">.env</span>}</td>
                <td>{a.name || <span className="muted">—</span>}</td>
                <td className="muted">{a.added_by}</td>
                <td className="muted">{dt(a.last_login)}</td>
                <td className="act">{a.source === 'web' && <button onClick={() => remove(a)}>ลบ</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
