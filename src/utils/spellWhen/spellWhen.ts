const MS_PER_MINUTE = 60 * 1000;
const MINUTES_PER_HOUR = 60;
const MS_PER_DAY = 24 * MINUTES_PER_HOUR * MS_PER_MINUTE;
const DAYS_PER_WEEK = 7;

/** A date's own local day, counted in UTC, where every day is as long. */
const dayOf = (date: Date): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;

/**
 * When something was, as a person says it: _just now_, _N minutes ago_ within
 * the hour, _today_, _yesterday_, _N days ago_ up to six, or the date.
 */
export function spellWhen(then: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - then.getTime()) / MS_PER_MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < MINUTES_PER_HOUR) {
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  }
  const days = dayOf(now) - dayOf(then);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < DAYS_PER_WEEK) return `${days} days ago`;
  return then.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}
