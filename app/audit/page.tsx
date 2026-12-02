'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/client';
import { AdminNav } from '../AdminNav';

type E = { at: string; actor: string; action: string; target: string; ip: string | null; result?: string; reason?: string; [k: string]: unknown };

const SKIP = new Set(['at', 'actor', 'action', 'target', 'ip', 'result', 'reason']);

export default function AuditPage() {
  const [list, setList] = useState<E[]>([]);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [onlyFail, setOnlyFail] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    const r = await api<{ entries: E[] }>('/api/audit?limit=500');
    if (r.ok) setList(r.data.entries);
    else setErr(r.data.error || 'โหลดไม่สำเร็จ');
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const k = q.trim().toLowerCase();
    return list.filter(
      (e) => (!onlyFail || e.result === 'fail') && (!k || [e.actor, e.action, e.target, e.ip ?? ''].some((s) => s.toLowerCase().includes(k))),
    );
  }, [list, q, onlyFail]);

  return (
    <div className="wrap" style={{ maxWidth: 1180 }}>
      <AdminNav />
      <div className="top">
        <div>
          <h1>ประวัติการใช้งาน (Audit)</h1>
          <div className="muted">แสดง {rows.length} จาก {list.length} รายการล่าสุด · เก็บเป็นไฟล์รายวันใน data/</div>
        </div>
        <button type="button" onClick={load}>รีเฟรช</button>
      </div>
      <div className="card">
        <div className="row">
          <input type="text" placeholder="กรองด้วยผู้ทำ / การกระทำ / เป้าหมาย / IP" value={q} onChange={(e) => setQ(e.target.value)} />
          <label style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={onlyFail} onChange={(e) => setOnlyFail(e.target.checked)} /> เฉพาะที่ล้มเหลว
          </label>
        </div>
        {err && <div className="err">{err}</div>}
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>เวลา</th><th>ผู้ทำ</th><th>การกระทำ</th><th>เป้าหมาย</th><th>ผล</th><th>รายละเอียด</th><th>IP</th></tr></thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={i}>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(e.at).toLocaleString('th-TH')}</td>
                  <td>{e.actor}</td>
                  <td>{e.action}</td>
                  <td>{e.target}</td>
                  <td>{e.result === 'fail' ? <span className="tag off">ล้มเหลว</span> : e.result === 'ok' ? <span className="tag on">สำเร็จ</span> : '—'}</td>
                  <td className="muted">
                    {[e.reason, ...Object.entries(e).filter(([k]) => !SKIP.has(k)).map(([k, v]) => `${k}=${v}`)].filter(Boolean).join(' · ')}
                  </td>
                  <td className="muted">{e.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <div className="muted" style={{ marginTop: 12 }}>ไม่มีรายการ</div>}
      </div>
    </div>
  );
}
