// BASE_URL = URL สาธารณะของระบบนี้ (รวม path ถ้ามี) เช่น https://hosp.local/reset-password
// ใช้ทั้งเป็น basePath ของ Next.js และเป็นฐานของลิงก์ one-time
const baseUrl = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
let basePath = '';
try {
  basePath = new URL(baseUrl).pathname.replace(/\/+$/, '');
} catch {}

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_CPA_AUTH_ENABLED: process.env.CPA_AUTH_ENABLED || 'false' },
  poweredByHeader: false,
};

export default nextConfig;
