import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_VERSES, getDailyVerse, verseLabel } from './dailyVerse';

test('every verse is complete and none repeats', () => {
  for (const r of DAILY_VERSES) assert.ok(r.book && r.chapter > 0 && r.verse > 0, JSON.stringify(r));
  assert.equal(new Set(DAILY_VERSES.map(verseLabel)).size, DAILY_VERSES.length);
});

test('stays the same all day and moves on at midnight', () => {
  const early = getDailyVerse(new Date(2026, 11, 31, 0, 1));
  assert.equal(getDailyVerse(new Date(2026, 11, 31, 23, 59)), early);
  const next = getDailyVerse(new Date(2027, 0, 1, 0, 1));
  assert.equal(DAILY_VERSES.indexOf(next), (DAILY_VERSES.indexOf(early) + 1) % DAILY_VERSES.length);
});
