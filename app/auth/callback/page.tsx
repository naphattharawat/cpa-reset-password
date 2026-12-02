'use client';
import { useEffect, useRef, useState } from 'react';
import { api, BASE } from '@/lib/client';

export default function CallbackPage() {
  const [err, setErr] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // code ใช้ได้ครั้งเดียว กันยิงซ้ำ (React strict mode)
    started.current = true;
    const p = new URLSearchParams(window.location.search);
    const code = p.get('code');
    const state = p.get('state');
    const gwErr = p.get('error');
    if (gwErr) {
      setErr(p.get('error_description') || `gateway ปฏิเสธการเข้าสู่ระบบ (${gwErr})`);
      return;
    }
    if (!code || !state) {
      setErr('ไม่พบ code หรือ state ในลิงก์');
      return;
    }
    api('/auth/cpa/exchange', { method: 'POST', json: { code, state } }).then((r) => {
      if (r.ok) window.location.replace(`${BASE}/`);
      else setErr(r.data.error || 'เข้าสู่ระบบไม่สำเร็จ');
    });
  }, []);

  return (
    <div className="narrow">
      <div className="card">
        <h1>เข้าสู่ระบบด้วย CPA SSO</h1>
        {err ? (
          <>
            <div className="err">{err}</div>
            <div className="actions">
              <a href={`${BASE}/login`}><button className="primary" type="button">กลับหน้า login</button></a>
            </div>
          </>
        ) : (
          <div className="muted">กำลังเข้าสู่ระบบ…</div>
        )}
      </div>
    </div>
  );
}
