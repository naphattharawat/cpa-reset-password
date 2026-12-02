'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { AdminNav } from '../AdminNav';

type D = { code: string; name: string | null };
type State = { active: D[]; snapshot: { at: string | null; by: string | null; items: D[] } | null };

function List({ items }: { items: D[] }) {
  return (
    <div style={{ maxHeight: 280, overflow: 'auto', marginTop: 12 }}>
      <table style={{ marginTop: 0 }}>
        <thead><tr><th>doctor.code</th><th>ชื่อ</th></tr></thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.code}><td>{d.code}</td><td>{d.name || <span className="muted">—</span>}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ProviderIdPage() {
  const [st, setSt] = useState<State | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<State>('/api/providerid');
    if (r.ok) setSt(r.data);
    else setErr(r.data.error || 'โหลดข้อมูลไม่สำเร็จ');
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(action: 'disable' | 'restore') {
    const text =
      action === 'disable'
        ? `เปลี่ยน force_provider_id_login จาก Y เป็น N ให้ ${st?.active.length} คน และจำรายชื่อไว้เพื่อคืนค่า ?`
        : `คืนค่าเป็น Y ให้ ${st?.snapshot?.items.length} คนที่เคยถูกเปลี่ยน ?`;
    if (!confirm(text)) return;
    setBusy(true); setErr(''); setMsg('');
    const r = await api<{ count: number }>('/api/providerid', { method: 'POST', json: { action } });
    if (r.ok) setMsg(action === 'disable' ? `เปลี่ยนเป็น N แล้ว ${r.data.count} คน` : `คืนค่าเป็น Y แล้ว ${r.data.count} คน`);
    else setErr(r.data.error || 'ไม่สำเร็จ');
    await load();
    setBusy(false);
  }

  return (
    <div className="wrap">
      <AdminNav />
      <div className="top">
        <div>
          <h1>เปลี่ยนการ login ProviderID</h1>
          <div className="muted">ตาราง doctor · คอลัมน์ force_provider_id_login · pk = code</div>
        </div>
        <button type="button" onClick={load} disabled={busy}>รีเฟรช</button>
      </div>
      {err && <div className="err" style={{ marginBottom: 12 }}>{err}</div>}
      {msg && <div className="okmsg" style={{ marginBottom: 12 }}>{msg}</div>}

      <div className="card">
        <h2>บังคับ login ด้วย ProviderID อยู่ (Y){st ? ` — ${st.active.length} คน` : ''}</h2>
        {!st ? <div className="muted">กำลังโหลด…</div> : st.active.length === 0 ? (
          <div className="muted">ไม่มีผู้ที่เป็น Y</div>
        ) : (
          <>
            <div className="muted">กดปุ่มด้านล่างเพื่อเปลี่ยนทุกคนในรายการนี้เป็น N ระบบจะจำรายชื่อไว้ให้คืนค่าได้</div>
            <List items={st.active} />
            <div className="actions">
              <button className="primary" disabled={busy} onClick={() => run('disable')}>เปลี่ยนทั้งหมดเป็น N</button>
            </div>
          </>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>รายชื่อที่จำไว้เพื่อคืนค่า{st?.snapshot ? ` — ${st.snapshot.items.length} คน` : ''}</h2>
        {!st ? null : !st.snapshot ? (
          <div className="muted">ยังไม่มีรายชื่อที่รอคืนค่า</div>
        ) : (
          <>
            <div className="muted">
              เปลี่ยนล่าสุดเมื่อ {st.snapshot.at ? new Date(st.snapshot.at).toLocaleString('th-TH') : '—'} โดย {st.snapshot.by || '—'}
            </div>
            <List items={st.snapshot.items} />
            <div className="actions">
              <button className="primary" disabled={busy} onClick={() => run('restore')}>คืนค่าเป็น Y</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
