#!/usr/bin/env node
// Regression: an unreadable folder must not discard the whole codebase map.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildMap } = require('../hooks/ponytail-map');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'map-unreadable-'));
fs.mkdirSync(path.join(root, 'src'));
fs.mkdirSync(path.join(root, 'locked'));
fs.writeFileSync(path.join(root, 'src', 'a.js'), 'export function alpha() {}\n');
fs.writeFileSync(path.join(root, 'locked', 'b.js'), 'export function beta() {}\n');

// Simulate EACCES for one folder. Root can read everything, so the failure is stubbed.
const realReaddir = fs.readdirSync;
fs.readdirSync = function (dir, opts) {
  if (String(dir).endsWith(path.sep + 'locked')) {
    const err = new Error('EACCES: permission denied, scandir'); err.code = 'EACCES'; throw err;
  }
  return realReaddir.call(fs, dir, opts);
};
let out;
try { out = buildMap(root); } finally { fs.readdirSync = realReaddir; fs.rmSync(root, { recursive: true, force: true }); }

assert.ok(out.includes('alpha'), 'readable folders still appear in the map');
console.log('map unreadable-folder checks passed');
