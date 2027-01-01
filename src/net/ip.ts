/** The address behind a way of writing it, as old network libraries read it: 10.20.0.5, 10.5, 0x0a140005, 169082885. */
export function ipOf(host: string): string | null {
  const parts = host.split('.');
  if (parts.length > 4) return null;
  const nums = parts.map((p) => (/^0x[0-9a-f]+$/i.test(p) ? parseInt(p, 16) : /^0[0-7]*$/.test(p) ? parseInt(p, 8) : /^[1-9]\d*$/.test(p) ? Number(p) : NaN));
  const last = nums.pop()!;
  // The last part fills all the bytes that are left.
  if (nums.some((n) => !(n < 256)) || !(last < 256 ** (4 - nums.length))) return null;
  const rest = Array.from({ length: 4 - nums.length }, (_, i) => Math.floor(last / 256 ** (3 - nums.length - i)) % 256);
  return [...nums, ...rest].join('.');
}
