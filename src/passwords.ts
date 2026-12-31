/** What people try first. Anything longer and rarer is stopped by the limits on attempts. */
const COMMON = new Set(
  `password password1 password12 password123 passw0rd p@ssw0rd p@ssword 1q2w3e4r 1q2w3e4r5t 1qaz2wsx qwerty12 qwerty123
  qwerty1234 qwertyui qwertyuiop qwer1234 q1w2e3r4 q1w2e3r4t5 zaq12wsx asdfghjk asdfghjkl zxcvbnm1 iloveyou iloveyou1 sunshine
  princess football baseball superman batman123 starwars whatever trustno1 welcome1 welcome123 letmein1 letmein123 admin123
  admin1234 administrator abcd1234 abc12345 a1b2c3d4 aa123456 changeme computer internet samsung1 michelle jennifer greenjack
  йцукенг йцукенгш йцукенгшщз пароль12 пароль123 qazwsxedc marina12 lovelove qwe123qwe 123qweasd 123qwe123 test1234 testtest`.split(/\s+/),
);
const ROWS = ['01234567890', '09876543210', 'abcdefghijklmnopqrstuvwxyz'];

export function isObvious(password: string, name: string): boolean {
  const p = password.normalize('NFKC').toLowerCase();
  if (COMMON.has(p)) return true;
  if (new Set(p).size < 3) return true; // 11111111, 12121212
  if (ROWS.some((r) => r.includes(p))) return true;
  // The name itself, with or without a few digits after it.
  return !!name && p.replace(/[\d!._-]+$/, '') === name.normalize('NFKC').toLowerCase().replace(/[\d!._-]+$/, '');
}
