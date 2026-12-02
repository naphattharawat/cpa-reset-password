'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, BASE } from '@/lib/client';

const MENU = [
  { href: '/', label: '1. เปลี่ยนรหัสผ่าน HOSxP' },
  { href: '/providerid', label: '2. เปิด/ปิด login ProviderID' },
  { href: '/admins', label: '3. จัดการผู้ดูแล' },
  { href: '/audit', label: '4. ประวัติการใช้งาน' },
];

export function AdminNav() {
  const path = usePathname();
  async function logout() {
    await api('/api/login', { method: 'DELETE' });
    window.location.href = `${BASE}/login`;
  }
  return (
    <nav className="nav">
      {MENU.map((m) => (
        <Link key={m.href} href={m.href} className={path === m.href ? 'active' : ''}>
          {m.label}
        </Link>
      ))}
      <button type="button" onClick={logout} className="nav-logout">ออกจากระบบ</button>
    </nav>
  );
}
