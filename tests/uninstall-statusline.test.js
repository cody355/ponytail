#!/usr/bin/env node
// Regression: uninstall must remove only ponytail's statusline segment and keep the user's
// command text as written. Quoted ';' or '&&' inside the user's segment are not separators.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const script = path.join(__dirname, '..', 'scripts', 'uninstall.js');

function uninstallWith(command) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'uninstall-sl-'));
  const claude = path.join(home, '.claude');
  fs.mkdirSync(claude, { recursive: true });
  const settings = path.join(claude, 'settings.json');
  fs.writeFileSync(settings, JSON.stringify({ theme: 'dark', statusLine: { type: 'command', command } }, null, 2));
  const r = spawnSync(process.execPath, [script], {
    env: { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: claude, XDG_CONFIG_HOME: path.join(home, '.config') },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(fs.readFileSync(settings, 'utf8'));
  fs.rmSync(home, { recursive: true, force: true });
  return out;
}

// User's quoted ';' stays put, and the ponytail segment goes.
let out = uninstallWith(`bash -c 'echo build; echo ok' && bash "$HOME/.claude/ponytail-statusline.sh"`);
assert.equal(out.statusLine.command, `bash -c 'echo build; echo ok'`);

// A user command with only quoted separators is left byte-for-byte alone when ponytail is not in it.
out = uninstallWith(`awk '{print 1; print 2}' && ponytail-statusline.sh`);
assert.equal(out.statusLine.command, `awk '{print 1; print 2}'`);

// Ponytail is the whole command: the statusLine entry is removed.
out = uninstallWith(`bash "/x/ponytail-statusline.sh"`);
assert.equal(out.statusLine, undefined);

// Other settings keys are kept.
assert.equal(out.theme, 'dark');

console.log('uninstall statusline checks passed');
