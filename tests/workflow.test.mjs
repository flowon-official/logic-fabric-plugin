// node --test tests/: what the plugin's text tells the agent, held to what the Logic Fabric Server offers. The Server
// keeps a change and refuses what its workflow doesn't allow; the plugin only tells the agent which of the Server's
// tools to call, so a tool, a refusal code or a command it names must be a real one.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');
const names = (folder, pattern) => readdirSync(join(root, folder)).map((file) => file.match(pattern)?.[1]).filter(Boolean).sort();

const COMMANDS = names('commands', /^(.+)\.md$/);
const AGENTS = names('agents', /^(.+)\.md$/);
const SKILLS = readdirSync(join(root, 'skills')).filter((name) => existsSync(join(root, 'skills', name, 'SKILL.md'))).sort();

// What the agent reads: the commands, the skills, the agents and, for Codex and Copilot, the setup skill.
const TEXT = [
  ...COMMANDS.map((name) => ['commands', `${name}.md`]),
  ...SKILLS.map((name) => ['skills', name, 'SKILL.md']),
  ...AGENTS.map((name) => ['agents', `${name}.md`]),
  ['ports', 'skills', 'setup', 'SKILL.md'],
].map((parts) => ({ file: parts.join('/'), text: read(...parts) }));

const WITH_README = [...TEXT, { file: 'README.md', text: read('README.md') }];

// The Server's tools for a change (ChangeTools, docs/module-changes-specs §5): there is none that decides.
const CHANGE_TOOLS = ['ListChanges', 'GetChange', 'ReadChangeDocument', 'OpenChange', 'ResumeChange', 'LeaveChange', 'SaveChangeDocument',
  'RequestApproval', 'UpdateChangeTask', 'AddChangeNote', 'SetChangeStage'];

// The codes a change's refusal carries (ModuleChangeErrorCodes). The last two answer a decision, which only the
// Console makes: an agent never meets them in a tool's answer.
const REFUSALS = ['ChangeRequired', 'ChangeNotInBuild', 'ChangeClosed', 'ChangeAwaitingAcceptance', 'ChangeStage', 'ChangeDocumentMissing',
  'ChangeDocumentTooLarge', 'ChangeTasksOpen', 'ChangeTaskUnknown', 'DeleteNotListed', 'RewriteNotListed', 'ChangeTestsNotRun',
  'ChangeTestsFailing', 'ChangeConflict', 'ChangeInvalid', 'ChangeNotFound',
  'ChangeNothingToDecide', 'ChangeDecisionNeedsPerson'];

// The authoring server lets a tool through in every stage when its name says it only reads (AuthoringToolCatalog).
const READS = /^(Get|List|Search|Validate|Build|Read)[A-Z]/;

const SERVER_TOOL = 'mcp__plugin_logic-fabric_logicfabric__';

function tools(agent) {
  const line = read('agents', `${agent}.md`).match(/^tools: (.+)$/m)?.[1] ?? '';

  return line.split(',').map((tool) => tool.trim()).filter(Boolean);
}

test('a change\'s tool or refusal code named anywhere is one the Server has', () => {
  const known = new Set([...CHANGE_TOOLS, ...REFUSALS]);

  for (const { file, text } of WITH_README) {
    // Compound names such as SaveChangeDocument or ChangeNotInBuild; "Changes" and "Change" are ordinary words.
    for (const [word] of text.matchAll(/\b(?:[A-Z][a-z]+){2,}\b/g)) {
      if (/Change|^RequestApproval$|^(Delete|Rewrite)Not/.test(word)) {
        assert.ok(known.has(word), `${file} names ${word}, which the Server doesn't have`);
      }
    }
  }
});

// lf's own tools (LfMcpSession): which Logic Fabric Server and module the folder works on. ListModules is the Server's.
const LF_TOOLS = ['ListServers', 'SelectServer', 'SelectModule'];

test('a tool that lists or selects a Server or a module is one lf has, and the server command uses all three', () => {
  const known = new Set([...LF_TOOLS, 'ListModules']);

  for (const { file, text } of WITH_README) {
    for (const [word] of text.matchAll(/\b(?:List|Select|Use|Switch|Set|Pick|Choose)(?:Active)?(?:Server|Module)s?\b/g)) {
      assert.ok(known.has(word), `${file} names ${word}, which lf doesn't have`);
    }
  }

  const command = read('commands', 'server.md');

  for (const tool of LF_TOOLS) {
    assert.ok(command.includes('`' + tool + '`'), `the server command doesn't call ${tool}`);
  }

  // Selecting is lf's, signing in is the user's: no text has the agent sign in with a token.
  for (const { file, text } of TEXT) {
    assert.doesNotMatch(text, /lf login[^\n]*--token/, `${file}: a token on a command line`);
  }

  // A module is selected, not written to a settings file and reconnected to.
  assert.doesNotMatch(read('commands', 'start.md'), /settings\.local\.json/);
  assert.match(read('commands', 'start.md'), /`SelectModule`/);
  assert.match(read('commands', 'status.md'), /`ListServers`/);
});

test('the authoring skill teaches every tool of a change, and every refusal an agent can meet', () => {
  const skill = read('skills', 'authoring', 'SKILL.md');

  for (const tool of CHANGE_TOOLS) {
    assert.ok(skill.includes(`\`${tool}`), `the authoring skill doesn't say when to call ${tool}`);
  }

  for (const code of REFUSALS.slice(0, -2)) {
    assert.ok(skill.includes(`\`${code}\``), `the authoring skill doesn't say what to do about ${code}`);
  }
});

test('no command, skill or agent decides for the owner: the Server has no tool for it, and the text names none', () => {
  for (const { file, text } of TEXT) {
    assert.doesNotMatch(text, /\b(ApproveChange|DecideChange|AcceptChange|RejectChange|CancelChange)\b/, file);
    assert.doesNotMatch(text, /\b(spec|plan) approve\b|\baccept (accept|reject)\b/, `${file}: a decision typed in the chat`);
  }
});

test('every command, skill and agent that is named exists', () => {
  const setup = existsSync(join(root, 'ports', 'skills', 'setup', 'SKILL.md')) ? ['setup'] : [];
  const known = new Set([...COMMANDS, ...SKILLS, ...AGENTS, ...setup]);

  for (const { file, text } of WITH_README) {
    for (const [, name] of text.matchAll(/[/$`]logic-fabric:([a-z-]+)/g)) {
      assert.ok(known.has(name), `${file} names logic-fabric:${name}, which doesn't exist`);
    }
  }
});

test('the README lists the commands, skills and agents the plugin has', () => {
  const readme = read('README.md');
  const row = (part) => [...(readme.match(new RegExp(`^\\| ${part} \\| ([^|]+) \\|`, 'm'))?.[1] ?? '').matchAll(/`([a-z-]+)`/g)].map((match) => match[1]).sort();

  assert.deepEqual(row('Commands'), COMMANDS);
  assert.deepEqual(row('Skills'), SKILLS);
  assert.deepEqual(row('Agents'), AGENTS);

  // The stages' table names a stage's command; each is one.
  for (const [, command] of readme.matchAll(/^\| [A-Z][a-z ]+ \| `([a-z]+)[^`]*` \|/gm)) {
    assert.ok(COMMANDS.includes(command), `the README's stages name the command ${command}`);
  }
});

test('the agents that review and explore can only read: the authoring server\'s reading tools, and no file', () => {
  for (const agent of ['explorer', 'reviewer', 'security-reviewer']) {
    const granted = tools(agent);

    assert.ok(granted.length > 0, `${agent} names its tools`);

    for (const tool of granted) {
      assert.ok(tool.startsWith(SERVER_TOOL), `${agent} has ${tool}, which isn't the authoring server's`);
      assert.match(tool.slice(SERVER_TOOL.length), READS, `${agent} has ${tool}, which doesn't only read`);
    }
  }

  for (const agent of ['reviewer', 'security-reviewer']) {
    assert.ok(tools(agent).includes(`${SERVER_TOOL}GetChange`) && tools(agent).includes(`${SERVER_TOOL}ReadChangeDocument`),
      `${agent} reads the change's documents from the Server`);
  }
});

test('the documenter writes a file, and nothing in the module', () => {
  const granted = tools('documenter');

  assert.ok(granted.includes('Write'));

  for (const tool of granted.filter((name) => name.startsWith(SERVER_TOOL))) {
    assert.match(tool.slice(SERVER_TOOL.length), READS, `the documenter has ${tool}, which doesn't only read`);
  }
});

test('the plugin has no hooks and starts one server: the workflow is held by the Server, not on the machine', () => {
  assert.equal(existsSync(join(root, 'hooks')), false, 'a hooks folder');

  for (const manifest of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.github/plugin/plugin.json']) {
    assert.equal('hooks' in JSON.parse(read(manifest)), false, `${manifest} names hooks`);
  }

  for (const client of ['codex', 'copilot']) {
    assert.equal(existsSync(join(root, 'ports', client, 'hooks.json')), false, `ports/${client}/hooks.json`);
  }

  assert.deepEqual(Object.keys(JSON.parse(read('.mcp.json')).mcpServers), ['logicfabric']);
});

test('nothing of a change is kept in the folder: no command, skill or agent names a file for it', () => {
  for (const { file, text } of TEXT) {
    assert.doesNotMatch(text, /\b(status|workspace)\.ya?ml\b|\blogic-fabric\/|\bchanges\/[<\w]|\bdashboard\b/i, `${file}: a file of a change`);
  }

  // The requirements document is the one file the plugin writes, and only its command and agent say where.
  const writers = TEXT.filter(({ text }) => /docs\/<module>-requirements\.md/.test(text)).map(({ file }) => file).sort();

  assert.deepEqual(writers, ['agents/documenter.md', 'commands/document.md']);
});

test('the server\'s launcher is the plugin\'s only script besides the document\'s', () => {
  assert.deepEqual(readdirSync(join(root, 'scripts')).sort(), ['bpmn.mjs', 'document.mjs', 'mcp.mjs']);
  assert.match(JSON.parse(read('.mcp.json')).mcpServers.logicfabric.args.join(' '), /scripts\/mcp\.mjs$/);
});
