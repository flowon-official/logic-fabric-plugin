// The launcher of the authoring server for Claude Code (scripts/mcp.mjs): what it hands to `lf mcp` - the folder the
// session works in, and where the folder's settings pin its sessions to start.
// Run: node --test tests/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const launcher = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'mcp.mjs');
const roots = [];

after(() => roots.forEach(root => rmSync(root, { recursive: true, force: true })));

// A project folder whose stand-in for lf is Node itself: started in the folder with the arguments `mcp ...`, it runs
// the file named mcp there, which writes the arguments it got to args.json. `settings` are the folder's Claude Code
// settings files, by name, each as the text to write.
function project(settings = {}) {
  const root = mkdtempSync(join(tmpdir(), 'lf-mcp-'));
  roots.push(root);
  writeFileSync(join(root, 'mcp'), 'require("fs").writeFileSync(require("path").join(__dirname, "args.json"), JSON.stringify(process.argv.slice(2)));\n');

  for (const [name, text] of Object.entries(settings)) {
    mkdirSync(join(root, '.claude'), { recursive: true });
    writeFileSync(join(root, '.claude', name), text);
  }

  return root;
}

const naming = (module, server) => JSON.stringify({ permissions: { allow: [] }, env: { ...(server ? { LF_SERVER: server } : {}), ...(module ? { LF_MODULE: module } : {}) } }, null, 2);

// What lf was started with: `folder`, the folder it was told to work for, and `pins`, the arguments after it.
function launch(root, { cwd = root, env = {} } = {}) {
  const result = spawnSync(process.execPath, [launcher], {
    cwd, encoding: 'utf8',
    env: { ...process.env, LF_MODULE: '', LF_SERVER: '', CLAUDE_PROJECT_DIR: '', LF_CLI: process.execPath, ...env },
  });
  let args = null;

  try {
    args = JSON.parse(readFileSync(join(root, 'args.json'), 'utf8'));
  } catch {
    // lf wasn't started.
  }

  if (args) {
    assert.equal(args[0], '--folder');
  }

  return { status: result.status, error: result.stderr, started: args !== null, folder: args ? realpathSync(args[1]) : null, pins: args ? args.slice(2) : null };
}

test('lf is told the folder the session works in, and nothing else: lf remembers its Server and module', () => {
  const root = project();
  const answer = launch(root);

  assert.equal(answer.status, 0);
  assert.equal(answer.folder, realpathSync(root));
  assert.deepEqual(answer.pins, []);

  // Settings that name neither leave it so.
  assert.deepEqual(launch(project({ 'settings.json': '{ "env": {} }' })).pins, []);
  assert.deepEqual(launch(project({ 'settings.json': '{ "env": { "LF_MODULE": "" } }' })).pins, []);
  assert.deepEqual(launch(project({ 'settings.json': '{ "env": { "LF_MODULE": 7 } }' })).pins, []);
  assert.deepEqual(launch(project({ 'settings.json': '{ "permissions": {} }' })).pins, []);

  // LF_MODULE and LF_SERVER in the environment are lf's own to read.
  assert.deepEqual(launch(project(), { env: { LF_MODULE: 'Billing', LF_SERVER: 'staging' } }).pins, []);
});

test('the folder is the project folder Claude Code names, not where the server happens to start', () => {
  const root = project({ 'settings.local.json': naming('Sales') });
  const elsewhere = mkdtempSync(join(tmpdir(), 'lf-mcp-'));
  roots.push(elsewhere);

  const answer = launch(root, { cwd: elsewhere, env: { CLAUDE_PROJECT_DIR: root } });

  assert.equal(answer.folder, realpathSync(root));
  assert.deepEqual(answer.pins, ['--module', 'Sales']);
});

test('a module the folder\'s settings name pins where its sessions start', () => {
  assert.deepEqual(launch(project({ 'settings.local.json': naming('Sales') })).pins, ['--module', 'Sales']);
  assert.deepEqual(launch(project({ 'settings.json': naming('Sales.Orders') })).pins, ['--module', 'Sales.Orders']);

  // As an editor on Windows may save it: with a byte order mark, and spaces around the name.
  assert.deepEqual(launch(project({ 'settings.json': '\uFEFF{ "env": { "LF_MODULE": " Billing " } }\r\n' })).pins, ['--module', 'Billing']);
});

test('a Server the folder\'s settings name is pinned too: by its sign-in\'s name, or by its address', () => {
  assert.deepEqual(launch(project({ 'settings.json': naming(null, 'staging') })).pins, ['--server', 'staging']);
  assert.deepEqual(launch(project({ 'settings.json': naming('Sales', 'https://contoso.logicfabric.example') })).pins,
    ['--server', 'https://contoso.logicfabric.example', '--module', 'Sales']);
});

test('one\'s own settings come before the shared ones, each variable by itself', () => {
  assert.deepEqual(launch(project({ 'settings.local.json': naming('Sales'), 'settings.json': naming('Billing') })).pins, ['--module', 'Sales']);

  // Settings of one's own that name no module leave it to the shared ones.
  assert.deepEqual(launch(project({ 'settings.local.json': '{ "env": { "OTHER": "1" } }', 'settings.json': naming('Billing') })).pins, ['--module', 'Billing']);
  assert.deepEqual(launch(project({ 'settings.local.json': naming(null, 'mine'), 'settings.json': naming('Billing', 'shared') })).pins,
    ['--server', 'mine', '--module', 'Billing']);
});

test('the folder\'s settings win over what the session started with', () => {
  assert.deepEqual(launch(project({ 'settings.local.json': naming('Sales') }), { env: { LF_MODULE: 'Billing' } }).pins, ['--module', 'Sales']);
});

test('settings that can\'t be read are passed over, and the server still starts', () => {
  const answer = launch(project({ 'settings.local.json': '{ "env": { "LF_MODULE": ', 'settings.json': naming('Billing') }));
  assert.equal(answer.status, 0);
  assert.deepEqual(answer.pins, ['--module', 'Billing']);
  assert.equal(answer.error.match(/settings\.local\.json couldn't be read/g)?.length, 1);

  assert.deepEqual(launch(project({ 'settings.json': 'not json' })).pins, []);
});

test('a pin that could be read as an option is refused', () => {
  const module = launch(project({ 'settings.local.json': naming('--surface') }));
  assert.equal(module.status, 1);
  assert.equal(module.started, false);
  assert.match(module.error, /isn't a module's name/);

  const server = launch(project({ 'settings.local.json': naming('Sales', '--token') }));
  assert.equal(server.status, 1);
  assert.equal(server.started, false);
  assert.match(server.error, /isn't a sign-in's name or a Server's address/);

  assert.equal(launch(project({ 'settings.json': naming(null, 'two words') })).status, 1);
});

test('a missing lf says how to install it and sign in', () => {
  const answer = launch(project({ 'settings.local.json': naming('Sales') }), { env: { LF_CLI: 'lf-that-does-not-exist' } });
  assert.equal(answer.status, 1);
  assert.match(answer.error, /dotnet tool install -g Flowon\.LogicFabric\.Cli/);
  assert.match(answer.error, /lf login --server/);
});
