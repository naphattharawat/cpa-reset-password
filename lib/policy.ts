// Password policy — ใช้ร่วมกันทั้งฝั่ง client (แสดงเช็คลิสต์) และ server (บังคับจริง)
// ปรับกติกาได้ที่ไฟล์นี้ไฟล์เดียว
export const POLICY = {
  minLength: 8,
  maxLength: 32,
  requireUpper: true,
  requireLower: true,
  requireDigit: true,
  requireSpecial: true,
};

export type PolicyCheck = { key: string; label: string; ok: boolean };

export function checkPassword(password: string, loginname = ''): PolicyCheck[] {
  const checks: PolicyCheck[] = [
    {
      key: 'length',
      label: `ยาว ${POLICY.minLength}-${POLICY.maxLength} ตัวอักษร`,
      ok: password.length >= POLICY.minLength && password.length <= POLICY.maxLength,
    },
  ];
  if (POLICY.requireUpper)
    checks.push({ key: 'upper', label: 'มีตัวพิมพ์ใหญ่ (A-Z)', ok: /[A-Z]/.test(password) });
  if (POLICY.requireLower)
    checks.push({ key: 'lower', label: 'มีตัวพิมพ์เล็ก (a-z)', ok: /[a-z]/.test(password) });
  if (POLICY.requireDigit)
    checks.push({ key: 'digit', label: 'มีตัวเลข (0-9)', ok: /\d/.test(password) });
  if (POLICY.requireSpecial)
    checks.push({
      key: 'special',
      label: 'มีอักขระพิเศษ (เช่น ! @ # $ %)',
      ok: /[^A-Za-z0-9\s]/.test(password),
    });
  checks.push({ key: 'nospace', label: 'ไม่มีช่องว่าง', ok: !/\s/.test(password) });
  checks.push({ key: 'ascii', label: 'ใช้ตัวอักษรภาษาอังกฤษ/ตัวเลข/สัญลักษณ์เท่านั้น', ok: /^[\x21-\x7E]*$/.test(password) });
  if (loginname) {
    checks.push({
      key: 'notuser',
      label: 'ไม่มีชื่อผู้ใช้ (user) อยู่ในรหัสผ่าน',
      ok: !password.toLowerCase().includes(loginname.toLowerCase()),
    });
  }
  return checks;
}

export function validatePassword(password: string, loginname = ''): string[] {
  return checkPassword(password, loginname)
    .filter((c) => !c.ok)
    .map((c) => c.label);
}

export function generatePassword(length = 12): string {
  const U = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const L = 'abcdefghijkmnopqrstuvwxyz';
  const D = '23456789';
  const S = '!@#$%^&*?';
  const all = U + L + D + S;
  const rnd = (n: number) => {
    const a = new Uint32Array(1);
    // rejection sampling เพื่อไม่ให้ bias
    const max = Math.floor(0x100000000 / n) * n;
    do crypto.getRandomValues(a);
    while (a[0] >= max);
    return a[0] % n;
  };
  const pick = (s: string) => s[rnd(s.length)];
  const chars = [pick(U), pick(L), pick(D), pick(S)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
