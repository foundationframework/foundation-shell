// PLT-W1-62 — unit coverage for the shell's formatting helpers.
//
// The locale rule of the platform is German first, English second (ch. 57): a relative time
// that falls back to an ISO string in a German UI is a defect, so the German case is asserted
// here rather than only the English one.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatCount,
  formatRelativeTime,
  formatUnreadCount,
  truncateLabel,
} from '../../src/shell/format.ts';

test('the unread badge collapses above the limit', () => {
  assert.equal(formatUnreadCount(0), '0');
  assert.equal(formatUnreadCount(1), '1');
  assert.equal(formatUnreadCount(99), '99');
  assert.equal(formatUnreadCount(100), '99+');
  assert.equal(formatUnreadCount(1000), '99+');
});

test('a negative or broken count reads as zero', () => {
  assert.equal(formatUnreadCount(-3), '0');
  assert.equal(formatUnreadCount(Number.NaN), '0');
});

test('the relative time is German in a German UI', () => {
  const now = Date.parse('2026-10-21T10:00:00Z');
  assert.equal(formatRelativeTime(now - 5 * 60_000, now, 'de-DE'), 'vor 5 Minuten');
  assert.equal(formatRelativeTime(now - 3 * 3_600_000, now, 'de-DE'), 'vor 3 Stunden');
});

test('the relative time is English in an English UI', () => {
  const now = Date.parse('2026-10-21T10:00:00Z');
  assert.equal(formatRelativeTime(now - 5 * 60_000, now, 'en'), '5 minutes ago');
  assert.equal(formatRelativeTime(now - 2 * 86_400_000, now, 'en'), '2 days ago');
});

test('a relative time accepts dates and epoch milliseconds alike', () => {
  const now = Date.parse('2026-10-21T10:00:00Z');
  const asDate = formatRelativeTime(new Date(now - 60_000), new Date(now), 'en');
  const asNumber = formatRelativeTime(now - 60_000, now, 'en');
  assert.equal(asDate, asNumber);
});

test('a broken timestamp renders as an empty string, never as "Invalid Date"', () => {
  assert.equal(formatRelativeTime(Number.NaN, Date.now(), 'en'), '');
  assert.equal(formatRelativeTime('nonsense', Date.now(), 'en'), '');
});

test('a label is truncated on a word boundary', () => {
  assert.equal(truncateLabel('Kundenauftrag Nord', 12), 'Kundenauftra…');
  assert.equal(truncateLabel('Kurz', 12), 'Kurz');
  assert.equal(truncateLabel('  Leer  ', 12), 'Leer');
});

test('a label that cannot be cut on a word boundary is cut hard', () => {
  assert.equal(truncateLabel('Kundenauftragsstueck', 8), 'Kundenau…');
});

test('a count carries its noun', () => {
  assert.equal(formatCount(1, 'file', 'files'), '1 file');
  assert.equal(formatCount(2, 'file', 'files'), '2 files');
  assert.equal(formatCount(0, 'file', 'files'), '0 files');
});
