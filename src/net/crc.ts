/** CRC-16/CCITT-FALSE. */
export function crc16(bytes: number[]): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

export const toHex = (bytes: number[]) =>
  bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');

export function fromHex(s: string): number[] | null {
  const clean = s.replace(/0x|[\s:,]/gi, '');
  if (!clean || clean.length % 2 || /[^0-9a-f]/i.test(clean)) return null;
  return clean.match(/../g)!.map((x) => parseInt(x, 16));
}

export const withCrc = (bytes: number[]) => {
  const c = crc16(bytes);
  return [...bytes, c >> 8, c & 0xff];
};

export const xor = (a: number[], b: number[]) => a.map((x, i) => x ^ (b[i] ?? 0));
