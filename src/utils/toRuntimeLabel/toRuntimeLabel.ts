/**
 * A runtime as the app writes it. Zero units are dropped rather than written,
 * so 42 minutes is `42m` and two hours flat is `2h`, never `0h 42m` or `2h 0m`.
 * One that is unknown, or leaves no unit at all, is no label.
 */
export function toRuntimeLabel(minutes: number | null): string | null {
  if (minutes === null) {
    return null;
  }

  const units: string[] = [];
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  if (hours > 0) {
    units.push(`${hours}h`);
  }
  if (remainder > 0) {
    units.push(`${remainder}m`);
  }

  return units.length === 0 ? null : units.join(' ');
}
