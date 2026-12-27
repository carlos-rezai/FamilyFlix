import { createHash } from 'node:crypto';

/**
 * The SHA-256 of a **Library sheet**'s bytes, in hex: what its Library folder
 * keeps of it.
 */
export function sheetHashOf(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Whether a sheet of these bytes is a **Foreign sheet** to the Library folder
 * that keeps `stored`: another hash than its own. With none stored, no sheet
 * is.
 */
export function isForeignSheet(bytes: Buffer, stored: string | null): boolean {
  return stored !== null && sheetHashOf(bytes) !== stored;
}
