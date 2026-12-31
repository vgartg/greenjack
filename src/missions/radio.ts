import type { Axis } from '../city/map';
import { crc16, withCrc } from '../net/crc';
import type { Ctx } from './types';

const SYNC = 0xa5;
const PRIORITY = 0x10;
const CODE = { NS: 0x01, EW: 0x02 } as const;

/** A priority request: sync, junction, command, phase, CRC-16. */
export const frame = (id: string, axis: Axis): number[] =>
  withCrc([SYNC, Number(id.slice(2)), PRIORITY, CODE[axis]]);

/** What a traffic light does with the bytes it hears. */
export function receive(bytes: number[], ctx: Ctx): string {
  if (bytes.length !== 6) return `dropped: 6 bytes expected, got ${bytes.length}`;
  if (bytes[0] !== SYNC) return 'dropped: no sync byte';
  const crc = crc16(bytes.slice(0, 4));
  if (bytes[4] !== crc >> 8 || bytes[5] !== (crc & 0xff)) return 'dropped: bad checksum';
  if (bytes[2] !== PRIORITY) return 'dropped: unknown command';
  const axis = bytes[3] === CODE.NS ? 'NS' : bytes[3] === CODE.EW ? 'EW' : null;
  if (!axis) return 'dropped: unknown phase';
  const id = 'M-' + String(bytes[1]).padStart(2, '0');
  if (!ctx.force(id, axis)) return 'no answer: nobody has this number';
  return `${id}: priority accepted, ${axis} for 12 s`;
}
