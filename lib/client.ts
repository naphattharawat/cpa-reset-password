// helper ฝั่ง browser: เติม basePath ให้ทุก request
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data: data as T & { error?: string; problems?: string[] } };
}
