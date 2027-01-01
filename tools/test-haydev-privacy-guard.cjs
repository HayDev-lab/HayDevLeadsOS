'use strict';
// Run from repo root: node tools/test-haydev-privacy-guard.cjs [path/to/guard.cjs]
async function run() {
const { spawnSync } = await import('node:child_process');
const { test } = await import('node:test');
const assert = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');

const guard = path.resolve(process.argv[2] || 'tools/haydev-privacy-guard.cjs');
const canary = 'TESTONLY_NEVER_ECHO_THIS_IN_LOGS';
function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'privacy test '));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
  const env = {
    PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(cwd,"empty.config"), GIT_TERMINAL_PROMPT: '0',
  };
  for (const k of ['SystemRoot','USERPROFILE','LOCALAPPDATA','COMSPEC', 'PATHEXT', 'TEMP', 'TMP']) {
    if (process.env[k]) env[k] = process.env[k];
  }
  function git(...args) {
    const p = spawnSync('git', args, { cwd, env, timeout: 10000 });
    assert.equal(p.status, 0, 'Fixture Git operation failed: ' + args[0]);
  }
  git('init', '-q', '--template=');
  git('config', 'user.name', 'Synthetic test');
  git('config', 'user.email', 'offline@example.invalid');
  git('config', 'core.hooksPath', '.disabled-test-hooks');
  const script = 'tools/haydev-privacy-guard.cjs';
  fs.mkdirSync(path.join(cwd, 'tools'));
  fs.copyFileSync(guard, path.join(cwd, script));

  function put(file, value = canary, staged = true) {
    const dest = path.join(cwd, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, value);
    if (staged) git('add', '--', file);
  }
  function check(mode, blocked) {
    const p = spawnSync(process.execPath, [script, '--' + mode],
      { cwd, env, encoding: 'utf8', timeout: 15000 });
    const logs = p.stdout + p.stderr;
    assert.ok(!logs.includes(canary), 'Guard printed file contents');
    assert.ok(!logs.includes('node:internal/') && !/\n +at /.test(logs), 'Guard crashed');
    assert.equal(p.status, blocked ? 1 : 0, 'Unexpected result for --' + mode);
  }
  return { git, put, check };
}

test('example, normal source, unusual filenames and untracked local config', t => {
  const { put, check } = fixture(t);
  put('.env.example', 'APP_URL=http://localhost\nAPI_KEY=\n');
  put('src/обычный файл.js', 'export const version = 1;\n');
  if (process.platform !== 'win32') put('tests/հայերեն\tи перенос\n.txt', 'example');
  put('.env.production', canary, false);
  check('staged', false);
  check('tracked', false);
});

for (const file of ['.env', 'api/.env.production', 'local/data.sqlite',
  'profile/Default/Network/Cookies', 'profile/Default/Login Data',
  'data/uploads/Անի Մ/счёт 01.pdf', 'certs/server.key']) {
  test('reject on first commit: ' + file, t => {
    const { put, check } = fixture(t);
    put(file);
    check('staged', true);
  });
}

test('tracked includes unchanged private files, staged excludes them and allows deletion', t => {
  const { put, git, check } = fixture(t);
  put('config/.env.production');
  git('commit', '-qm', 'Simulated previously tracked file');
  put('src/clean.js', 'export const version = 1;\n');
  check('staged', false);
  check('tracked', true);
  git('rm', '-q', '--', 'config/.env.production');
  check('staged', false);
  check('tracked', false);
});

test('renamed SQLite payload is evaluated from index only', t => {
  const { put, check } = fixture(t);
  const sample = Buffer.alloc(512);
  sample.write('SQLite format 3\0', 'ascii');
  sample.writeUInt16BE(512, 16);
  const name = 'cache/копия 1.bin';
  put(name, sample);
  put(name, 'safe', false);
  check('staged', true);
  check('tracked', true);
  put(name, 'safe');
  put(name, sample, false);
  check('staged', false);
  check('tracked', false);
});

test('templates cannot carry secret-shaped values', t => {
  const { put, check } = fixture(t);
  put('config/runtime.env.example','SERVICE_API_KEY='+('ab3MZ1t'.repeat(5))+'\n');
  check('tracked', true);
  put('config/runtime.env.example','SERVICE_API_KEY=\nOTHER_OPTION_WITH_LONG_VARIABLE_NAME=false\n');
  put('src/env.ts','export const mode = 1;');
  check('tracked', false);
});

test('private key marker and harmless text in same file extension', t => {
  const { put, check } = fixture(t);
  put('notes.txt', ['-----BEGIN','PRIVATE KEY-----'].join(' ')+'\n'+canary);
  check('staged',true);
  put('notes.txt','Documentation without secrets');
  check('staged',false);
});
}
run().catch(() => {
  console.error('Privacy guard tests could not start. Run with Node 18+ and Git.');
  process.exitCode = 2;
});
