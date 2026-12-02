import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'รีเซ็ตรหัสผ่าน HOSxP',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
