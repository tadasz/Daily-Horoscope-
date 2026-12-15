// Unit tests for model-output parsing (no network).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseLenientJSON, stripJsonFences } from '../src/services/llm.js';

describe('parseLenientJSON', () => {
  it('parses pretty-printed JSON (the old parser broke this)', () => {
    const text = '{\n  "subject": "Hi",\n  "reading": "Line one\\nLine two"\n}';
    assert.deepEqual(parseLenientJSON(text), { subject: 'Hi', reading: 'Line one\nLine two' });
  });

  it('accepts raw newlines and tabs inside string values', () => {
    const text = '{\n  "reading": "## Big Three\n\nYour Sun\tshines",\n  "technical_section": "Sun 24° ℞"\n}';
    assert.deepEqual(parseLenientJSON(text), {
      reading: '## Big Three\n\nYour Sun\tshines', technical_section: 'Sun 24° ℞',
    });
  });

  it('keeps escaped quotes intact', () => {
    assert.deepEqual(parseLenientJSON('{"a": "she said \\"hi\\"\nthen left"}'), { a: 'she said "hi"\nthen left' });
  });

  it('strips code fences and surrounding prose', () => {
    assert.deepEqual(parseLenientJSON('Here you go:\n```json\n{"x": 1}\n```'), { x: 1 });
    assert.equal(stripJsonFences('```json\n{"x":1}\n```'), '{"x":1}');
  });

  it('throws when there is no JSON', () => {
    assert.throws(() => parseLenientJSON('no json here'), /No JSON object/);
  });
});
