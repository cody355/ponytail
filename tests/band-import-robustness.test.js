#!/usr/bin/env node
// Regression tests: a UTF-8 BOM must not hide a transcript's first record, and token counts
// stored as strings must add up as numbers instead of concatenating.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readRecords, sessionStats } = require('../hooks/ponytail-band-import');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'band-robust-'));
const prompt = { type: 'user', uuid: 'u1', sessionId: 'S', timestamp: '2026-12-01T10:00:00.000Z', cwd: '/home/dev/app', message: { role: 'user', content: 'hello' } };
const reply = (usage) => ({ type: 'assistant', uuid: 'a1', sessionId: 'S', timestamp: '2026-12-01T10:00:05.000Z', cwd: '/home/dev/app',
  message: { id: 'm1', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'hi' }], usage } });
const write = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };
const lines = recs => recs.map(r => JSON.stringify(r)).join('\n') + '\n';

// BOM: the first line is a user prompt. Before the fix it was dropped and the session had no turn.
const plain = write('plain.jsonl', lines([prompt, reply({ input_tokens: 10, output_tokens: 20 })]));
const bom = write('bom.jsonl', '﻿' + lines([prompt, reply({ input_tokens: 10, output_tokens: 20 })]));
assert.equal(readRecords(bom).length, readRecords(plain).length, 'a BOM must not hide the first record');
const bomStats = sessionStats(readRecords(bom), [], 'bom');
assert.equal(bomStats.turns, 1, 'the prompt behind a BOM still starts a turn');
assert.equal(bomStats.tokens, 30);

// String token counts: must sum as numbers, not concatenate ("0" + "5" + "7" would give "057").
const strs = write('strings.jsonl', lines([prompt, reply({ input_tokens: '5', output_tokens: '7' })]));
const strStats = sessionStats(readRecords(strs), [], 'strings');
assert.strictEqual(strStats.tokens, 12, 'string token counts add as numbers');
assert.strictEqual(strStats.output, 7, 'string output count adds as a number');

// Normal numeric usage is unchanged.
const numStats = sessionStats(readRecords(plain), [], 'plain');
assert.strictEqual(numStats.tokens, 30);
assert.strictEqual(numStats.output, 20);

fs.rmSync(dir, { recursive: true, force: true });
console.log('band import robustness checks passed');
