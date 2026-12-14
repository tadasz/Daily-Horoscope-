// Unit tests for memory logic (no server, no DB needed).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMemory, formatMemoriesForPrompt, planMemoryChanges,
} from '../src/services/memory.js';

describe('normalizeMemory', () => {
  it('keeps a valid memory', () => {
    const m = normalizeMemory({
      content: '  Has a job interview  ', category: 'career', importance: 4, event_date: '2026-12-20',
    });
    assert.deepEqual(m, {
      content: 'Has a job interview', category: 'career', importance: 4,
      event_date: '2026-12-20', replaces: null,
    });
  });

  it('rejects empty or malformed input', () => {
    assert.equal(normalizeMemory(null), null);
    assert.equal(normalizeMemory('text'), null);
    assert.equal(normalizeMemory({ content: '   ' }), null);
    assert.equal(normalizeMemory({ category: 'career' }), null);
  });

  it('defaults unknown category and clamps importance', () => {
    const m = normalizeMemory({ content: 'x', category: 'astrology', importance: 99 });
    assert.equal(m.category, 'other');
    assert.equal(m.importance, 5);
    assert.equal(normalizeMemory({ content: 'x', importance: -3 }).importance, 1);
    assert.equal(normalizeMemory({ content: 'x', importance: 'high' }).importance, 3);
  });

  it('drops invalid dates', () => {
    assert.equal(normalizeMemory({ content: 'x', event_date: 'null' }).event_date, null);
    assert.equal(normalizeMemory({ content: 'x', event_date: 'next Friday' }).event_date, null);
    assert.equal(normalizeMemory({ content: 'x', event_date: '2026-02-30' }).event_date, null);
  });

  it('truncates very long content', () => {
    assert.equal(normalizeMemory({ content: 'a'.repeat(2000) }).content.length, 500);
  });
});

describe('formatMemoriesForPrompt', () => {
  const rows = [
    { id: 'id-1', content: 'Has a job interview', event_date: '2026-12-16' },
    { id: 'id-2', content: 'Sister is called Ona', event_date: null },
    { id: 'id-3', content: 'Broke up with partner', event_date: new Date('2026-12-04T00:00:00Z') },
  ];

  it('returns empty text for no memories', () => {
    assert.deepEqual(formatMemoriesForPrompt([]), { text: '', refMap: {} });
  });

  it('formats bullets with relative dates', () => {
    const { text } = formatMemoriesForPrompt(rows, { today: '2026-12-14' });
    assert.equal(text, [
      '- Has a job interview (2026-12-16, in 2 days)',
      '- Sister is called Ona',
      '- Broke up with partner (2026-12-04, 10 days ago)',
    ].join('\n'));
  });

  it('adds refs and a ref map when asked', () => {
    const { text, refMap } = formatMemoriesForPrompt(rows, { today: '2026-12-15', withRefs: true });
    assert.ok(text.startsWith('[m1] Has a job interview (2026-12-16, tomorrow)'));
    assert.deepEqual(refMap, { m1: 'id-1', m2: 'id-2', m3: 'id-3' });
  });

  it('uses Lithuanian relative dates', () => {
    const { text } = formatMemoriesForPrompt([rows[0]], { today: '2026-12-16', isLithuanian: true });
    assert.equal(text, '- Has a job interview (2026-12-16, šiandien)');
  });
});

describe('planMemoryChanges', () => {
  it('maps replaces refs to ids and ignores unknown refs', () => {
    const planned = planMemoryChanges([
      { content: 'Got the job', category: 'career', importance: 5, replaces: 'm1' },
      { content: 'Started yoga', replaces: 'm99' },
    ], { m1: 'id-1' });
    assert.equal(planned.length, 2);
    assert.equal(planned[0].supersedes, 'id-1');
    assert.equal(planned[1].supersedes, null);
  });

  it('drops invalid and duplicate entries', () => {
    const planned = planMemoryChanges([
      { content: 'Loves tarot' }, { content: 'loves tarot' }, { content: '' }, null,
    ]);
    assert.equal(planned.length, 1);
  });

  it('handles non-array input', () => {
    assert.deepEqual(planMemoryChanges(undefined), []);
    assert.deepEqual(planMemoryChanges({}), []);
  });
});
