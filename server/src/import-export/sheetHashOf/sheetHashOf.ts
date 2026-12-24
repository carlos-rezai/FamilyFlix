import { createHash } from 'node:crypto';

/**
 * The SHA-256 of a **Library sheet**'s bytes, in hex: what its Library folder
 * keeps of it, and what tells a **Foreign sheet** from this library's own.
 */
export function sheetHashOf(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}
