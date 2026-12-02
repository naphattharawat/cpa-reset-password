'use client';
import { checkPassword } from '@/lib/policy';

export function PolicyList({ password, loginname }: { password: string; loginname: string }) {
  return (
    <ul className="policy">
      {checkPassword(password, loginname).map((c) => (
        <li key={c.key} className={c.ok ? 'ok' : ''}>
          {c.label}
        </li>
      ))}
    </ul>
  );
}
