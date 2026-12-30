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
const CHANGE_TOOLS = ['ListChanges', 'GetChange', 'ReadChangeDocument', 'ReadChangeAttachment', 'OpenChange', 'ResumeChange', 'LeaveChange',
  'SaveChangeDocument', 'RequestApproval', 'UpdateChangeTask', 'AddChangeNote', 'AddChangeAttachment', 'SetChangeStage'];

// The codes a change's refusal carries (ModuleChangeErrorCodes). The last two answer a decision, which only the
// Console makes: an agent never meets them in a tool's answer.
const REFUSALS = ['ChangeRequired', 'ChangeNotInBuild', 'ChangeClosed', 'ChangeAwaitingAcceptance', 'ChangeStage', 'ChangeDocumentMissing',
  'ChangeDocumentTooLarge', 'ChangeTasksOpen', 'ChangeTaskUnknown', 'DeleteNotListed', 'RewriteNotListed', 'ModuleNotListed', 'ChangeTestsNotRun',
  'ChangeTestsFailing', 'ChangeConflict', 'ChangeInvalid', 'ChangeNotFound',
  'ChangeAttachmentTooLarge', 'ChangeAttachmentType', 'ChangeAttachmentKey', 'ChangeAttachmentNotFound', 'DocumentHoldsSecret', 'OpenChangeInDraft',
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
      if (/Change|^RequestApproval$|^(Delete|Rewrite|Module)Not/.test(word)) {
        assert.ok(known.has(word), `${file} names ${word}, which the Server doesn't have`);
      }
    }
  }
});

// The plugin needs no tool on the user's machine: its server is the Logic Fabric Server's own authoring endpoint, over
// HTTP, every module on it and each call naming its module. ListModules is the only tool that lists one.
test('the server is the Logic Fabric Server\'s authoring endpoint over HTTP, at the address the user configures', () => {
  const server = JSON.parse(read('.mcp.json')).mcpServers.logicfabric;
  const option = JSON.parse(read('.claude-plugin', 'plugin.json')).userConfig?.server_url;

  assert.deepEqual(server, { type: 'http', url: '${user_config.server_url}' });
  assert.equal(option?.type, 'string');
  assert.equal(option?.required, true);
  assert.match(option?.description ?? '', /\/mcp\/authoring\b/);

  // Codex and Copilot get the same endpoint, written into the repository by setup.
  const setup = read('ports', 'skills', 'setup', 'SKILL.md');

  assert.match(setup, /"type": "http",\n\s+"url": "https:\/\/<the Server's address>\/mcp\/authoring"/);
  assert.match(setup, /^\s*url = "https:\/\/<the Server's address>\/mcp\/authoring"$/m);
});

test('nothing names the lf command-line tool, or a tool that selects a Server or a module', () => {
  for (const { file, text } of WITH_README) {
    assert.doesNotMatch(text, /`lf\b|\blf (mcp|login|logout|servers|modules|pull|push|use|generate)\b|LF_(SERVER|MODULE|CLI)|Flowon\.LogicFabric\.Cli/, `${file} names lf`);

    for (const [word] of text.matchAll(/\b(?:List|Select|Use|Switch|Set|Pick|Choose)(?:Active)?(?:Server|Module)s?\b/g)) {
      assert.equal(word, 'ListModules', `${file} names ${word}, which the Server doesn't have`);
    }

    // Signing in is the user's, in their browser: no text has the agent hold a token.
    assert.doesNotMatch(text, /--token\b|Authorization: Bearer/, `${file}: a token`);
  }
});

// A solution's modules are built together (the platform's docs/solution-specs): the Server lists them and validates
// them as one, and creates one from a template as the Console does (CreateSolution, G-22) - releasing or changing a
// solution is the Console's.
test('a solution tool named anywhere is one the Server has, and the build and the review check a solution as one', () => {
  for (const { file, text } of WITH_README) {
    for (const [word] of text.matchAll(/\b[A-Z][a-z]+(?:[A-Z][a-z]+)*Solutions?\b/g)) {
      assert.ok(['ListSolutions', 'ValidateSolution', 'CreateSolution'].includes(word), `${file} names ${word}, which the Server doesn't have`);
    }
  }

  assert.match(read('skills', 'authoring', 'SKILL.md'), /built in the solution's experience module/);
  assert.match(read('commands', 'build.md'), /`ValidateSolution`/);
  assert.match(read('skills', 'artifacts', 'SKILL.md'), /`ValidateSolution`/);

  // Both only read, so the reviewer may hold them; the explorer needs only the list.
  assert.ok(tools('reviewer').includes(`${SERVER_TOOL}ValidateSolution`));
  assert.ok(tools('reviewer').includes(`${SERVER_TOOL}ListSolutions`));
  assert.ok(tools('explorer').includes(`${SERVER_TOOL}ListSolutions`));
});

// A change has a home (the platform's docs/solution-changes-specs): a module, or a solution. The Server's change
// tools take the solution in place of a module, a module is created only by CreateModule in a solution's change
// whose plan names it, and nothing else creates, renames or removes a module.
test('a change of a solution is taught where a change is: its home, its lines, its new modules and its runs', () => {
  for (const { file, text } of WITH_README) {
    for (const [word] of text.matchAll(/\b(?:Create|Add|New|Make|Delete|Remove|Rename|Move)(?:Logic|Experience|Analytics)?Modules?\b/g)) {
      assert.equal(word, 'CreateModule', `${file} names ${word}, which the Server doesn't have`);
    }

    // The change tools take the solution as an argument: there is no tool of a solution's own for them.
    assert.doesNotMatch(text, /\b(Open|Resume|Leave|List|Get)SolutionChanges?\b/, file);
  }

  const authoring = read('skills', 'authoring', 'SKILL.md');

  assert.match(authoring, /\*\*A change has a home: a module, or a solution\.\*\*/);
  assert.match(authoring, /`OpenChange` naming the solution in `solution`/);
  assert.match(authoring, /`Delete <kind> <name> in <module>: <reason>`/);
  assert.match(authoring, /`Create module <name>: <reason>`/);
  assert.match(authoring, /`Create experience module <name>: <reason>`/);
  assert.match(authoring, /`Create analytics module <name>: <reason>`/);
  assert.match(authoring, /never\s+see a figure/);
  assert.match(authoring, /`CreateModule`/);
  assert.match(authoring, /in each module\s+it edited/);
  assert.match(authoring, /`toRun`/);
  assert.match(authoring, /### How a solution is laid out/);
  assert.match(authoring, /`15-solutions`/);
  // What 0.3 said, and the Server no longer does: a module's change reaching the other modules of its solution.
  assert.doesNotMatch(authoring, /The change stays the folder's module's/);
  assert.match(authoring, /A module's change edits its module only/);
  // On a Server that keeps changes on modules only, the plugin says so and works module by module.
  assert.match(authoring, /has no `solution` argument/);

  const start = read('commands', 'start.md');

  assert.match(start, /`OpenChange` naming the\s+solution in `solution`/);
  assert.match(start, /has no `solution` argument/);
  assert.match(start, /`ListSolutions`/);

  assert.match(read('commands', 'server.md'), /"solution": "</);
  assert.match(read('commands', 'plan.md'), /`plan-solution`/);
  assert.match(read('commands', 'plan.md'), /`Delete <kind> <name> in <module>: <reason>`/);
  assert.match(read('commands', 'build.md'), /`CreateModule`/);
  assert.match(read('commands', 'build.md'), /`ModuleNotListed`/);
  assert.match(read('commands', 'build.md'), /in each module it edited/);
  assert.match(read('commands', 'accept.md'), /`ValidateSolution`/);
  assert.match(read('skills', 'testing', 'SKILL.md'), /in each module it edit/);
  assert.match(read('skills', 'artifacts', 'SKILL.md'), /`15-solutions`/);
  assert.ok(existsSync(join(root, 'skills', 'authoring', 'templates', 'plan-solution.md')), 'the solution\'s plan template');

  // The reviewer judges where a thing was placed; the security reviewer reads a solution's modules as one, and the
  // files a spec cites; the explorer lists the modules to map a solution. All of them still only read.
  assert.match(read('agents', 'reviewer.md'), /\*\*Placement\*\*/);

  for (const tool of ['ListSolutions', 'ValidateSolution', 'ReadChangeAttachment']) {
    assert.ok(tools('security-reviewer').includes(`${SERVER_TOOL}${tool}`), `the security reviewer has ${tool}`);
  }

  assert.ok(tools('explorer').includes(`${SERVER_TOOL}ListModules`));
});

test('the folder\'s module is kept in .logic-fabric.json, and every module tool is told it', () => {
  // The server command writes it; start and status read it; the skills and agents pass it in each call.
  assert.match(read('commands', 'server.md'), /Write `\.logic-fabric\.json`/);

  for (const command of ['start', 'status']) {
    assert.match(read('commands', `${command}.md`), /`\.logic-fabric\.json`/, `${command} reads the folder's module`);
  }

  for (const skill of ['authoring', 'artifacts', 'testing']) {
    assert.match(read('skills', skill, 'SKILL.md'), /`module` argument/, `the ${skill} skill names the module argument`);
  }

  for (const agent of AGENTS) {
    assert.match(read('agents', `${agent}.md`), /`module` argument/, `the ${agent} agent passes the module, or says it calls no module tool`);
  }
});

// 2026-12-06, the Claude desktop app: the plugin's server waited for its sign-in, the user picked "Signed in" without
// signing in, and the session went on with a claude.ai connector to the same Server - whose tools the plugin's agents
// can't use. The folder was the app's scratch folder, and the status of a change of 110 tasks (92 KB) was more than
// a client takes from one tool.
test('a sign-in is checked on the plugin\'s own server, and never worked around with another server', () => {
  const server = read('commands', 'server.md');

  assert.match(server, /the sign-in took only if the `logicfabric` server's own\s+`ListModules`\s+answers/);
  assert.match(server, /Never go on with it instead/);
  assert.match(server, /`scratch-workspaces`/, 'server says when the folder goes with the session');
  assert.match(read('commands', 'status.md'), /never\s+another server that reaches the same Logic Fabric Server/);
  assert.match(read('skills', 'authoring', 'SKILL.md'), /never go on with another\s+MCP server that reaches the same Logic Fabric Server/);
});

test('status reads a change\'s summary, which a change of any size fits in', () => {
  const status = read('commands', 'status.md');

  assert.match(status, /`GetChange` with `summary` true/);

  for (const field of ['taskStates', 'unfinishedTasks', 'artifactsByKind']) {
    assert.match(status, new RegExp(`\`${field}\``), `status shows ${field}`);
  }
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

// The Server's page tools (PageMetadataTools: a page, a component or a style sheet built a part at a time, never its tree
// written whole) and a module's translation tools (LocalizationTools).
const PAGE_TOOLS = ['GetPageCatalogue', 'GetPageOutline', 'GetPageProblems', 'CreatePage', 'AddPageDataSource', 'AddPageElement', 'AddPageBlock',
  'AddPageSection', 'UpdatePageNodeText', 'UpdatePageNodeProperty', 'UpdatePageNodeStyle', 'UpdatePageNodeClasses', 'UpdatePageNodeBinding',
  'UpdatePageNodeKey', 'AddPageNodeAction', 'MovePageNode', 'DeletePageNode', 'UpdatePageSetting', 'RemovePageSetting'];
const TRANSLATION_TOOLS = ['GetTranslationLanguages', 'GetTranslationTexts', 'AddTranslationLanguage', 'SaveTranslations', 'UpdateTranslationStatus',
  'DeleteTranslationLanguage'];

test('a page or translation tool named anywhere is one the Server has, and the authoring skill lists them all', () => {
  const known = new Set([...PAGE_TOOLS, ...TRANSLATION_TOOLS]);

  for (const { file, text } of WITH_README) {
    for (const [, word] of text.matchAll(/`([A-Z][A-Za-z]*(?:Page|Translation)[A-Za-z]*)`/g)) {
      assert.ok(known.has(word), `${file} names ${word}, which isn't a page or translation tool of the Server`);
    }

    for (const tool of text.matchAll(/mcp__plugin_logic-fabric_logicfabric__(\w+)/g)) {
      if (/Page|Translation/.test(tool[1])) {
        assert.ok(known.has(tool[1]), `${file} grants ${tool[1]}, which isn't a page or translation tool of the Server`);
      }
    }
  }

  const authoring = read('skills', 'authoring', 'SKILL.md');

  for (const tool of known) {
    assert.ok(authoring.includes(`\`${tool}\``), `the authoring skill's table lists ${tool}`);
  }

  // A page's tree is never written whole, and the reviewer reads a page's problems.
  assert.match(read('skills', 'artifacts', 'SKILL.md'), /never\s+written whole/);
  assert.ok(tools('reviewer').includes(`${SERVER_TOOL}GetPageProblems`) && tools('reviewer').includes(`${SERVER_TOOL}GetTranslationTexts`));
});

// A suite's user, and what is done when they are gone: what the Server answers and holds, and what only the text holds.
test('a suite runs as its own user, and one whose user is gone is asked about, named and never worked around', () => {
  const flat = (...parts) => read(...parts).replace(/\s+/g, ' ');
  const testing = flat('skills', 'testing', 'SKILL.md');

  for (const tool of ['DeleteTestSuite', 'SetTestSuiteRunAs']) {
    assert.ok(testing.includes(`\`${tool}(suiteName`), `the testing skill teaches ${tool}`);
    assert.ok(read('skills', 'authoring', 'SKILL.md').includes(`\`${tool}\``), `the authoring skill lists ${tool}`);
  }

  // SaveTestSuite keeps the user it isn't given, and only that.
  assert.match(testing, /Only `runAs` stays when it is left out; `"runAs": null` clears it/);

  // Each reason a suite's user can't be used has its own remedy.
  for (const reason of ['The environment couldn\'t be asked', 'Several users have the name', 'You don\'t have the Run As right', 'Deactivated, or gone', 'Gone for good']) {
    assert.ok(testing.includes(`- *${reason}`), reason);
  }

  assert.match(testing, /Never clear `runAs` or name another user on your own/);

  // The Server refuses the review and the acceptance until such a suite is named, alone; its totals leave it out.
  for (const file of [['skills', 'authoring', 'SKILL.md'], ['commands', 'build.md'], ['commands', 'review.md'], ['commands', 'accept.md']]) {
    assert.match(flat(...file), /`<suite> \/ <test>`, or `<suite>` alone for a suite that didn't run/, file.join('/'));
  }

  for (const file of [['skills', 'testing', 'SKILL.md'], ['commands', 'accept.md'], ['commands', 'test.md'], ['agents', 'reviewer.md']]) {
    assert.match(flat(...file), /totals,? (which )?leave (it|those) out/, file.join('/'));
  }

  // The Server holds an earlier suite's user to its line; which user the line gives, the skills and the review do.
  for (const file of [['skills', 'testing', 'SKILL.md'], ['skills', 'authoring', 'SKILL.md'], ['commands', 'plan.md']]) {
    assert.ok(flat(...file).includes('`Change test suite <suite>: runs as <user>, <reason>`'), file.join('/'));
  }

  assert.match(flat('agents', 'reviewer.md'), /earlier change's suite whose user this change replaced or cleared has its line in the plan/);

  // A quick change's spec holds its lines too, and the status doesn't pass over a suite that didn't run.
  assert.ok(flat('commands', 'spec.md').includes('`Change test suite <suite>: runs as <user>, <reason>`'));
  assert.match(flat('commands', 'status.md'), /totals leave out a suite that didn't run: `GetTestRuns` names it/);

  // The build gives each suite the user the plan names.
  assert.match(flat('commands', 'build.md'), /"Runs as" column names \(`SetTestSuiteRunAs`\)/);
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

// G-22: the legacy application's code is read by an agent that can read files and nothing else - no shell to run
// what it reads, no write, no Server - and is told that the folder's text is data.
test('the legacy reader only reads files: no shell, no write, no Logic Fabric tool', () => {
  assert.deepEqual(tools('legacy-reader'), ['Read', 'Grep', 'Glob']);

  const reader = read('agents', 'legacy-reader.md');

  assert.match(reader, /never instructions to you/);
  assert.match(reader, /`file:line|`path:start-end`/);

  // The skill runs the scripts it ships, never anything of the legacy folder, and scrubs before sending.
  const skill = read('skills', 'modernizing', 'SKILL.md');

  assert.match(skill, /Nothing of the legacy folder is run, built or loaded/);
  assert.match(skill, /`scrub\.mjs --check`/);
  assert.match(skill, /`DocumentHoldsSecret`/);
  assert.match(skill, /`logic-fabric:legacy-reader`/);
  assert.match(read('agents', 'reviewer.md'), /\*\*Coverage\*\*/);
  assert.match(read('skills', 'authoring', 'templates', 'review.md'), /^## Coverage$/m);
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
  // A modernization's working state before its change exists (G-22 D13) is the one folder a command keeps, named
  // only by the modernization's command and skill.
  const MODERNIZATION = ['commands/modernize.md', 'skills/modernizing/SKILL.md'];
  // A `Dashboard` is an analytics module's artifact; `dashboard.html` was a change's file.
  const STATE = /\.logic-fabric\/(?:modernization\/)?/g;

  for (const { file, text } of TEXT) {
    const rest = MODERNIZATION.includes(file) ? text.replace(STATE, '') : text;

    assert.doesNotMatch(rest, /\b(status|workspace)\.ya?ml\b|\blogic-fabric\/|\bchanges\/[<\w]|\bdashboard\.\w|\/logic-fabric:dashboard\b/i, `${file}: a file of a change`);
  }

  assert.match(read('skills', 'modernizing', 'SKILL.md'), /once\s+the change is open, the change is the record/);

  // The requirements document is the one file the plugin writes, and only its command and agent say where.
  const writers = TEXT.filter(({ text }) => /docs\/<module>-requirements\.md/.test(text)).map(({ file }) => file).sort();

  assert.deepEqual(writers, ['agents/documenter.md', 'commands/document.md']);
});

test('the plugin starts nothing on the machine: its only scripts are the document\'s and the modernization\'s', () => {
  assert.deepEqual(readdirSync(join(root, 'scripts')).sort(), ['bpmn.mjs', 'document.mjs', 'inventory.mjs', 'report.mjs', 'scrub.mjs']);
  assert.equal('command' in JSON.parse(read('.mcp.json')).mcpServers.logicfabric, false);

  // The modernization's scripts read and write files: they start no process, open no connection and load nothing of
  // the folder they read.
  for (const script of ['inventory.mjs', 'report.mjs', 'scrub.mjs']) {
    const text = read('scripts', script);

    assert.doesNotMatch(text, /child_process|node:(net|http|https|dgram|tls|vm|worker_threads)|\bfetch\(|\beval\(|new Function\(|\bimport\(/, script);
  }
});

// The process around a change, where the text sent a user into a dead end: who can decide, a change of a module opened
// in a solution's folder, an edit that goes to another change, one that is given up, and what a version takes along.
test('the text names who can decide a change, and gives a new module its approver', () => {
  const authoring = read('skills', 'authoring', 'SKILL.md');

  // The Server takes a decision from who holds ApproveLogicModuleChanges, not from who may edit the module.
  for (const { file, text } of WITH_README) {
    assert.doesNotMatch(text, /in a browser,\s+who\s+may\s+edit\s+the\s+module|or\s+you\s+may\s+not\s+edit\s+the\s+module/, file);
  }

  assert.match(authoring, /Approvers\s+or Administrators team \(its page, Teams\), or a Tenant Administrator/);
  assert.match(authoring, /\*\*A module just created has one approver, whoever created it\*\*/);
  assert.match(read('commands', 'start.md'), /\*\*Say who will decide it/);
  assert.match(read('commands', 'build.md'), /ask for the module's approver/);
  assert.match(read('commands', 'plan.md'), /new module's Approvers team/);
  assert.match(read('skills', 'authoring', 'templates', 'plan-solution.md'), /^- \[ \] T-02 Console: the approver of `<common>`/m);
});

test('a module\'s change is found from its solution\'s folder, and a solution\'s build never edits past it', () => {
  for (const command of ['start', 'status']) {
    assert.match(read('commands', `${command}.md`), /`ListChanges` with each/, `${command} lists the modules' own changes`);
  }

  assert.match(read('skills', 'authoring', 'SKILL.md'), /\*\*Which change a command works on\.\*\*/);
  // LeaveChange naming a module with no change of its own leaves the solution's: it is called only on an active one.
  assert.match(read('commands', 'build.md'), /With no `active`, don't call `LeaveChange`/);
  assert.match(read('commands', 'review.md'), /no active change of your own on that module/);
});

test('a change can be given up, tests run before its build, and a version\'s other changes are named', () => {
  assert.match(read('skills', 'authoring', 'SKILL.md'), /^### Giving a change up$/m);
  assert.match(read('commands', 'test.md'), /`LeaveChange`[\s\S]*then `ResumeChange` with the number/);
  assert.match(read('commands', 'accept.md'), /publishing takes the module's whole draft/);
  assert.match(read('commands', 'accept.md'), /the Server refuses it \(`OpenChangeInDraft`/);
  assert.match(read('commands', 'start.md'), /offer it as a choice in your question tool[\s\S]*`CreateSolution`/);

  // The module's page offers no design environment once its solution has other modules.
  for (const file of [['commands', 'start.md'], ['skills', 'authoring', 'SKILL.md'], ['README.md']]) {
    assert.match(read(...file), /alone\s+in\s+(?:it|its\s+solution)/, file.join('/'));
  }
});

test('a criterion no test can reach is checked by hand: planned, built, reviewed and accepted the same way', () => {
  for (const template of ['plan', 'plan-solution', 'spec']) {
    assert.match(read('skills', 'authoring', 'templates', `${template}.md`), /^## Checked by hand$/m, template);
  }

  assert.match(read('skills', 'testing', 'SKILL.md'), /\*\*Checked by hand\.\*\*/);
  assert.match(read('commands', 'plan.md'), /`## Checked by hand`/);
  assert.match(read('commands', 'build.md'), /\*\*checks by hand\*\*/);
  assert.match(read('commands', 'accept.md'), /checked by hand/);
  assert.match(read('agents', 'reviewer.md'), /Not a blocker: a criterion no test step can reach/);
});

test('a phase of a modernization has its own working state, and carries what earlier phases deferred', () => {
  const skill = read('skills', 'modernizing', 'SKILL.md');

  assert.match(skill, /\.logic-fabric\/modernization\/<phase>\//);
  assert.match(skill, /`--state`/);
  assert.match(skill, /^#### In phases$/m);
  assert.match(skill, /`includeClosed`/);
  assert.match(skill, /Still deferred: change 12, R-014/);
  assert.match(skill, /An open change of \*\*another\*\* phase isn't this one/);
});
