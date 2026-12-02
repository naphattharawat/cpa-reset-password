'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { validatePassword } from '@/lib/policy';
import { PolicyList } from '../../PolicyList';

export default function ResetPage({ params }: { params: { token: string } }) {
  const [state, setState] = useState<'loading' | 'invalid' | 'form' | 'done'>('loading');
  const [loginname, setLoginname] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ loginname: string }>(`/api/reset/${params.token}`).then((r) => {
      if (r.ok) {
        setLoginname(r.data.loginname);
        setState('form');
      } else setState('invalid');
    });
  }, [params.token]);

  const valid = validatePassword(pw, loginname).length === 0 && pw === pw2;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await api(`/api/reset/${params.token}`, { method: 'POST', json: { password: pw } });
    if (r.ok) setState('done');
    else {
      if (r.status === 410) setState('invalid');
      setErr(r.data.error || 'ไม่สำเร็จ');
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <div className="card">
        <h1>ตั้งรหัสผ่านใหม่</h1>
        {state === 'loading' && <div className="muted">กำลังตรวจสอบลิงก์…</div>}
        {state === 'invalid' && <div className="err">ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้ไปแล้ว — กรุณาติดต่อผู้ดูแลระบบเพื่อขอลิงก์ใหม่</div>}
        {state === 'done' && <div className="okmsg">เปลี่ยนรหัสผ่านเรียบร้อยแล้ว สามารถเข้าใช้งาน HOSxP ด้วยรหัสผ่านใหม่ได้ทันที</div>}
        {state === 'form' && (
          <form onSubmit={submit}>
            <div className="muted">ผู้ใช้: <b>{loginname}</b></div>
            <label htmlFor="p1">รหัสผ่านใหม่</label>
            <input id="p1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            <label htmlFor="p2">ยืนยันรหัสผ่านใหม่</label>
            <input id="p2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            {pw2 && pw !== pw2 && <div className="err">รหัสผ่านทั้งสองช่องไม่ตรงกัน</div>}
            <PolicyList password={pw} loginname={loginname} />
            {err && <div className="err">{err}</div>}
            <div className="actions">
              <button className="primary" disabled={!valid || busy}>บันทึกรหัสผ่าน</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
