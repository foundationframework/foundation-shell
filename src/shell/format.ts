'use client';
// @ottili/foundation-shell — subpath "./shell/format"
//
// The pure formatting helpers of the shell (PLT-W1-62). Every user-facing number, time and
// label the shell renders goes through one of these, so the locale rules (de-DE first,
// English second — ch. 57) live in exactly one place and can be unit-tested in node.

/** The largest count the unread badge shows before it collapses to `99+`. */
export const UNREAD_BADGE_LIMIT = 99;

/**
 * The unread count as the bell shows it. Anything above the limit collapses to `99+`, so the
 * badge never changes the width of the topbar while a flood is arriving.
 */
export function formatUnreadCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  const whole = Math.floor(count);
  return whole > UNREAD_BADGE_LIMIT ? `${UNREAD_BADGE_LIMIT}+` : String(whole);
}

/**
 * A relative time ("vor 5 Minuten"), formatted for the locale.
 *
 * The shell renders notification timestamps and "last synchronised" lines; both need the same
 * rule, and both must not fall back to a raw ISO string in a German UI.
 */
export function formatRelativeTime(
  value: Date | number,
  now: Date | number,
  locale: string,
): string {
  const then = value instanceof Date ? value.getTime() : value;
  const reference = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(then) || !Number.isFinite(reference)) return '';
  const deltaSeconds = Math.round((then - reference) / 1000);
  const absolute = Math.abs(deltaSeconds);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (absolute < 60) return formatter.format(deltaSeconds, 'second');
  const minutes = Math.round(deltaSeconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return formatter.format(days, 'day');
  const months = Math.round(days / 30);
  if (Math.abs(months) < 12) return formatter.format(months, 'month');
  return formatter.format(Math.round(months / 12), 'year');
}

/**
 * Truncates a label to `maxLength` characters on a word boundary, with an ellipsis. Used for
 * the breadcrumb window and the mobile-nav labels, where the full text would wrap the row.
 */
export function truncateLabel(text: string, maxLength: number): string {
  const trimmed = text.trim();
  if (maxLength <= 0) return '';
  if (trimmed.length <= maxLength) return trimmed;
  const cut = trimmed.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  const head = lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut;
  return `${head.trimEnd()}…`;
}

/**
 * A count with its noun. `formatCount(2, 'file', 'files')` yields "2 files".
 *
 * The caller supplies both forms, because the words belong to the catalogue and not to this
 * helper: the German plural of a noun cannot be derived from the English one, and a helper
 * that guessed would put "2 file" or "2 files" in a German UI.
 */
export function formatCount(count: number, singular: string, plural: string): string {
  const whole = Number.isFinite(count) ? Math.floor(count) : 0;
  const word = Math.abs(whole) === 1 ? singular : plural;
  return `${whole} ${word}`;
}
