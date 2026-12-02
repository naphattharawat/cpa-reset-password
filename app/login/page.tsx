'use client';
import { useState } from 'react';
import { api, BASE } from '@/lib/client';

const CPA_ENABLED = process.env.NEXT_PUBLIC_CPA_AUTH_ENABLED === 'true';

const PROVIDERS = [
  { id: 'providerid', name: 'ProviderID', desc: 'สำหรับเจ้าหน้าที่ผู้ให้บริการสุขภาพ', logo: 'providerid.webp' },
  { id: 'thaid', name: 'ThaID', desc: 'แอป ThaID กรมการปกครอง', logo: 'thaid.png' },
  { id: 'mymoph', name: 'MyMOPH', desc: 'บัญชี กระทรวงสาธารณสุข', logo: 'mymoph.png' },
  { id: 'ldap', name: 'รหัสเจ้าหน้าที่', desc: 'รหัสเจ้าหน้าที่และรหัสผ่านขององค์กร', logo: 'ldap.svg' },
];

export default function LoginPage() {
  const [username, setU] = useState('');
  const [password, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await api('/api/login', { method: 'POST', json: { username, password } });
    if (r.ok) window.location.href = `${BASE}/`;
    else {
      setErr(r.data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      setBusy(false);
    }
  }

  async function cpa(provider?: string) {
    setBusy(true);
    setErr('');
    const r = await api<{ url: string }>(`/auth/cpa/login-url${provider ? `?provider=${provider}` : ''}`);
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else {
      setErr(r.data.error || 'เริ่มเข้าสู่ระบบด้วย CPA SSO ไม่สำเร็จ');
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <div className="card">
        <h1>เข้าสู่ระบบผู้ดูแล</h1>
        <div className="muted">ระบบรีเซ็ตรหัสผ่าน HOSxP</div>

        {CPA_ENABLED && (
          <div style={{ marginTop: 16 }}>
            <button
              type="button"
              className="sso-btn"
              disabled={busy}
              onClick={() => cpa()}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                width: '100%', minHeight: 48, padding: '12px 18px', border: 'none', borderRadius: 10,
                background: 'linear-gradient(135deg,#0f172a 0%,#1d4ed8 100%)',
                color: '#fff', textDecoration: 'none', fontSize: 14, fontWeight: 500,
                boxShadow: '0 3px 10px rgba(29,78,216,.25)', cursor: 'pointer',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              เข้าสู่ระบบด้วย CPA SSO (One-Click)
            </button>

            <div className="divider"><span>หรือเข้าสู่ระบบด้วย</span></div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="prov-btn"
                  disabled={busy}
                  onClick={() => cpa(p.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: '12px 14px',
                    background: '#fff', border: '1px solid #cfd9e3', borderRadius: 12, textAlign: 'left',
                    color: '#17212f', cursor: 'pointer',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${BASE}/assets/providers/${p.logo}`} alt="" width={40} height={40} style={{ borderRadius: 10, objectFit: 'contain' }} />
                  <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <b>{p.name}</b>
                    <span style={{ fontSize: '0.85rem', color: '#536579' }}>{p.desc}</span>
                  </span>
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#8aa0b5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m7 4 6 6-6 6" />
                  </svg>
                </button>
              ))}
            </div>

            <div className="divider"><span>หรือใช้บัญชีผู้ดูแลภายใน</span></div>
          </div>
        )}

        <form onSubmit={submit}>
          <label htmlFor="u">ชื่อผู้ใช้</label>
          <input id="u" type="text" autoComplete="username" value={username} onChange={(e) => setU(e.target.value)} />
          <label htmlFor="p">รหัสผ่าน</label>
          <input id="p" type="password" autoComplete="current-password" value={password} onChange={(e) => setP(e.target.value)} />
          <div className="actions">
            <button className="primary" disabled={busy || !username || !password}>เข้าสู่ระบบ</button>
          </div>
        </form>
        {err && <div className="err">{err}</div>}
      </div>
    </div>
  );
}
