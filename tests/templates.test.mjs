// node --test tests/: the plan and spec templates, read as the Logic Fabric Server reads a change's documents. The
// Server takes a plan's tasks and the deletes it allows from the text, so a template that drifts from what it reads
// would have every plan written from it lose its tasks, or have its deletes refused.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mentions, namesForChange, namesForDelete, namesModule, tasks } from './change-text.mjs';

const template = (name) => readFileSync(new URL(`../skills/authoring/templates/${name}.md`, import.meta.url), 'utf8');

test('the copy of the Server\'s reading takes the tasks the Server\'s own tests take', () => {
  const plan = [
    '# Plan', '', '## Tasks', '', '### Data',
    '- [ ] T-01 Create entity `Order`  REQ-1',
    '- [x] T-02: Create entity `Customer`    REQ-2, REQ-3',
    '', '#### Flows',
    '  * [X] T-3a Create flow PlaceOrder',
    '- [ ] T-10. Wire the API',
    '', '## Notes',
    '- [ ] T-11 Outside the sections',
  ].join('\n');

  assert.deepEqual(tasks(plan), [
    { id: 'T-01', title: 'Create entity `Order`', section: 'Data' },
    { id: 'T-02', title: 'Create entity `Customer`', section: 'Data' },
    { id: 'T-3a', title: 'Create flow PlaceOrder', section: 'Flows' },
    { id: 'T-10', title: 'Wire the API', section: 'Flows' },
    { id: 'T-11', title: 'Outside the sections', section: null },
  ]);

  for (const line of ['- [ ] Not a task', '- T-01 no checkbox', '- [ ] T- no digits', '- [ ] T-05x9 an id that runs on',
    '- [ ] T-05_b an id that runs on', '- [?] T-01 an odd checkbox', '-[ ] T-01 no space', '     - [ ] T-01 a code block',
    'T-01 Create entity', '']) {
    assert.deepEqual(tasks(line), [], line);
  }

  assert.deepEqual(
    tasks('- [ ] T-01 First\r\n- [ ] t-02 lower case isn\'t an id\r\n- [x] T-01 Again\r\n- [ ] T-02 Second'),
    [{ id: 'T-01', title: 'First', section: null }, { id: 'T-02', title: 'Second', section: null }]);
});

test('the copy of the Server\'s reading names the deletes the Server\'s own tests name', () => {
  for (const [approved, kind, name] of [
    ['Delete Entity OrderLine: merged into Order', 'Entity', 'OrderLine'],
    ['- Delete flow `PlaceOrder`: replaced by SubmitOrder', 'Flow', 'PlaceOrder'],
    ['* **Delete** entity **Invoice**: no longer billed here', 'Entity', 'Invoice'],
    ['Deleted Entity Foo', 'Entity', 'Foo'],
    ['Deletes entity Foo : unused', 'Entity', 'Foo'],
    ['Deleting (Entity \'Foo\'): unused', 'Entity', 'Foo'],
    ['Deletion of entity Foo:', 'Entity', 'Foo'],
    ['DELETE Entity Foo: shouting', 'Entity', 'Foo'],
    ['Delete test suite Order rules: superseded', 'TestSuite', 'Order rules'],
    ['First line\r\nDelete Entity Foo: second line\r\nThird', 'Entity', 'Foo'],
    // A kind is read whatever the spelling of its words; a small word may follow it; none asked for: the name alone.
    ['Delete BusinessProcess Order: replaced', 'BusinessProcess', 'Order'],
    ['Delete business process Order: replaced', 'BusinessProcess', 'Order'],
    ['Delete the Business-Process `Order`: replaced', 'BusinessProcess', 'Order'],
    ['Delete external REST API Order: replaced', 'ExternalRestApi', 'Order'],
    ['Delete data model Order: replaced', 'DataModel', 'Order'],
    ['Delete the flow named Order: replaced', 'Flow', 'Order'],
    ['Delete the flow called "Order": replaced', 'Flow', 'Order'],
    ['Delete logic module Order: replaced', 'LogicModule', 'Order'],
    ['Delete Order: replaced', '', 'Order'],
  ]) {
    assert.equal(namesForDelete(approved, kind, name), true, `${approved} names ${kind} ${name}`);
  }

  // A line names a thing of the kind it says.
  for (const [approved, kind] of [
    ['Delete Flow Order: replaced', 'Entity'],
    ['Delete Order: replaced', 'Entity'],
    ['Delete the Order entity: replaced', 'Entity'],
    ['Delete workflow Order: replaced', 'Flow'],
    ['Delete process Order: replaced', 'BusinessProcess'],
    ['Delete data Order: replaced', 'DataModel'],
    ['Delete entity or flow Order: replaced', 'Entity'],
    ['Delete Entity named after Order: replaced', 'Entity'],
  ]) {
    assert.equal(namesForDelete(approved, kind, 'Order'), false, `${approved} doesn't name the ${kind} Order`);
  }

  for (const [approved, name] of [
    ['Delete Entity OrderLine: merged into Order', 'Order'],
    ['Delete Entity OrderLine: merged into Order', 'Line'],
    ['Delete Entity OrderLines: merged', 'OrderLine'],
    ['Delete Entity Foo and Bar: together', 'Foo'],
    ['Delete Entity Foo and Bar: together', 'Bar'],
    ['Delete: Foo', 'Foo'],
    ['Delete Entity Foo: gone', 'foo'],
    ['We will not undelete Foo', 'Foo'],
    ['Deleterious Foo', 'Foo'],
    ['Keep Entity Foo', 'Foo'],
    ['Remove dependency Billing: unused', 'Billing'],
    ['Foo: delete it', 'Foo'],
    ['', 'Foo'],
    ['Delete Entity Foo: gone', ''],
    ['Delete Entity Foo: gone', '   '],
  ]) {
    assert.equal(namesForDelete(approved, 'Entity', name), false, `${approved} doesn't name "${name}"`);
  }

  assert.equal(namesForDelete('- Remove dependency Billing: unused', 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete('Removal of dependency `Billing`', 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete('Delete dependency Billing: unused', 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete('Remove the dependency on module Billing: unused', 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete('Premove dependency Billing: unused', 'dependency', 'Billing', true), false);
  assert.equal(namesForDelete('Remove Billing: unused', 'dependency', 'Billing', true), false);

  const long = `Delete Entity Foo: ${'x'.repeat(2000)}`;

  assert.equal(namesForDelete(long, 'Entity', 'Foo'), false);
  assert.equal(namesForDelete(`${long}\nDelete Entity Foo: said shortly`, 'Entity', 'Foo'), true);
});

test('the copy reads a test with its suite, a line that changes one, and a text that mentions one, as the Server does', () => {
  const deletes = '- Delete test Order rules / priced: the price is the catalog\'s now\n- Delete test Pricing/AC-2: taxed twice: wrong since 2.0\n';

  assert.equal(namesForDelete(deletes, 'test', 'Order rules / priced'), true);
  assert.equal(namesForDelete(deletes, 'test', 'Order rules/priced'), true);
  assert.equal(namesForDelete(deletes, 'test', 'Pricing / AC-2: taxed twice'), true);
  assert.equal(namesForDelete(deletes, 'test', 'Pricing / AC-2'), true, 'a name with a colon ends at either colon');
  assert.equal(namesForDelete(deletes, 'test', 'priced'), false, 'its name alone isn\'t the test');
  assert.equal(namesForDelete(deletes, 'test', 'Pricing / priced'), false);
  assert.equal(namesForDelete(deletes, 'test', 'Pricing / AC'), false);

  const plan = [
    '- Change test Order rules / priced: the discount applies before tax now',
    '- Rewrites test Order rules / taxed: the rate is the region\'s',
    '- Updating the test `Order rules / shipped`',
    '- Rename test Order rules / old name: says what it proves',
    '- Replaced test Order rules / replaced: superseded',
    '- Delete test Order rules / gone: no longer a rule',
    '- Keep test Order rules / kept: still holds',
    '- Exchange test Order rules / exchanged: not a word for it',
  ].join('\n');

  for (const name of ['priced', 'taxed', 'shipped', 'old name', 'replaced', 'gone']) {
    assert.equal(namesForChange(plan, 'test', `Order rules / ${name}`), true, name);
  }

  for (const name of ['kept', 'exchanged', 'missing']) {
    assert.equal(namesForChange(plan, 'test', `Order rules / ${name}`), false, name);
  }

  assert.equal(namesForDelete(plan, 'test', 'Order rules / priced'), false, 'a line that changes a test doesn\'t delete it');
  assert.equal(namesForChange(plan, 'Flow', 'Order rules / priced'), false, 'the kind is the line\'s');

  const review = '| Order rules/priced | fails until the price list is imported |\nAlso open: Pricing / AC-2: taxed twice.';

  assert.equal(mentions(review, 'Order rules / priced'), true);
  assert.equal(mentions(review, 'Pricing / AC-2: taxed twice'), true);
  assert.equal(mentions(review, 'Order rules / taxed'), false);
  assert.equal(mentions(review, ''), false);
});

// A solution's change (the platform's docs/solution-changes-specs §4): its members may each have a thing of a name, so
// a line says whose, after the name and before the colon. The cases are the Server's own (ChangeTextTests).
test('the copy reads the module a line names its thing of, as the Server does', () => {
  for (const [approved, kind, name, module] of [
    ['Delete Entity OrderLine in sales: merged into Order', 'Entity', 'OrderLine', 'sales'],
    ['- Delete flow `PlaceOrder` in `sales`: replaced', 'Flow', 'PlaceOrder', 'sales'],
    ['Delete entity Invoice from module billing: no longer billed', 'Entity', 'Invoice', 'billing'],
    ['Delete entity Invoice of the-ledger_2: gone', 'Entity', 'Invoice', 'the-ledger_2'],
    ['* **Delete** entity **Invoice** in **billing**: gone', 'Entity', 'Invoice', 'billing'],
    ['Deleted Entity Foo in sales', 'Entity', 'Foo', 'sales'],
    ['Delete test Pricing / AC-2.1 Gold order is priced in sales: replaced', 'test', 'Pricing / AC-2.1 Gold order is priced', 'sales'],
    ['Delete test Pricing/priced IN sales: replaced', 'test', 'Pricing / priced', 'sales'],
    ['Delete Entity Order in sales in sales: the entity is called \'Order in sales\'', 'Entity', 'Order in sales', 'sales'],
  ]) {
    assert.equal(namesForDelete(approved, kind, name, false, module, true), true, `${approved} names ${kind} ${name} of ${module}`);

    // What it names is that module's, whoever reads it.
    assert.equal(namesForDelete(approved, kind, name, false, module), true, approved);
    assert.equal(namesForDelete(approved, kind, name, false, 'elsewhere', true), false, approved);
    assert.equal(namesForDelete(approved, kind, name, false, 'elsewhere'), false, approved);
    assert.equal(namesForDelete(approved, kind, name), false, approved);
  }

  // In a solution's change a line that names no module, or another, names nothing.
  for (const approved of [
    'Delete Entity OrderLine: merged into Order',
    'Delete Entity OrderLine in sales-eu: merged',
    'Delete Entity OrderLine in presales: merged',
    'Delete Entity OrderLine in Sales: merged',
    'Delete Entity OrderLine: it was in sales',
    'Delete Entity OrderLine and its lines in sales: merged',
    'Delete Entity OrderLine at sales: merged',
    'In sales, delete Entity OrderLine: merged',
  ]) {
    assert.equal(namesForDelete(approved, 'Entity', 'OrderLine', false, 'sales', true), false, approved);
  }

  // A line with no module is read as before where none is asked for.
  const plan = 'Delete Entity OrderLine: merged\nChange test Pricing / taxed in sales: the rate\nRemove dependency billing in sales: moved\n';

  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine'), true);
  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine', false, 'sales'), true);
  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine', false, 'sales', true), false);
  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine', false, null, true), false);

  assert.equal(namesForChange(plan, 'test', 'Pricing / taxed', 'sales', true), true);
  assert.equal(namesForChange(plan, 'test', 'Pricing / taxed', 'portal', true), false);
  assert.equal(namesForChange(plan, 'test', 'Pricing / taxed'), false);

  assert.equal(namesForDelete(plan, 'dependency', 'billing', true, 'sales', true), true);
  assert.equal(namesForDelete(plan, 'dependency', 'billing', true, 'portal', true), false);
  assert.equal(namesForDelete(plan, 'dependency', 'sales', true, 'billing', true), false);
});

test('the copy reads a line that creates a module, as the Server does', () => {
  for (const [approved, name, kind] of [
    ['Create module billing: invoices are their own', 'billing', 'Logic'],
    ['- Create a new module `billing`: invoices', 'billing', 'Logic'],
    ['Create logic module named billing', 'billing', 'Logic'],
    ['Creates the module **claims-core**: shared', 'claims-core', 'Logic'],
    ['Create experience module portal: the customers\' site', 'portal', 'Experience'],
    ['CREATE AN EXPERIENCE MODULE called portal.eu: the European site', 'portal.eu', 'Experience'],
    ['Create analytics module insight: how the business does', 'insight', 'Analytics'],
    ['First\r\nCreate module billing: second line\r\nThird', 'billing', 'Logic'],
  ]) {
    assert.equal(namesModule(approved, name, kind), true, approved);

    // It says the kind of module: no module of the other kind is made by it.
    for (const other of ['Logic', 'Experience', 'Analytics'].filter((one) => one !== kind)) {
      assert.equal(namesModule(approved, name, other), false, approved);
    }
  }

  for (const [approved, name] of [
    ['Create flow Quote in module sales: prices a quote', 'sales'],
    ['Create entity module: an entity called module', 'module'],
    ['Add dependency on module common', 'common'],
    ['Create module billing-eu: the European one', 'billing'],
    ['Create module rebilling: again', 'billing'],
    ['Create module Billing: invoices', 'billing'],
    ['Create module: billing', 'billing'],
    ['Recreate module billing: again', 'billing'],
    ['Create module billing and ledger: both', 'billing'],
    ['Create experience logic module billing: neither', 'billing'],
    ['Delete module billing: gone', 'billing'],
    ['', 'billing'],
    ['Create module billing: invoices', ''],
  ]) {
    assert.equal(namesModule(approved, name, 'Logic'), false, `${approved} creates no logic module "${name}"`);
    assert.equal(namesModule(approved, name, 'Experience'), false, `${approved} creates no experience module "${name}"`);
    assert.equal(namesModule(approved, name, 'Analytics'), false, `${approved} creates no analytics module "${name}"`);
  }
});

test('the plan template\'s tasks are tasks to the Server: each id once, its title without the requirement, under its group', () => {
  const plan = template('plan');
  const read = tasks(plan);
  const lines = plan.split('\n').filter((line) => /^\s*[-*] \[/.test(line));

  assert.ok(read.length >= 6, 'the template shows a task of each group');
  assert.equal(read.length, lines.length, 'every checkbox line of the template is a task');
  assert.deepEqual(read.map((task) => task.id), [...read.map((task) => task.id)].sort(), 'in the order of their ids');

  for (const task of read) {
    assert.match(task.id, /^T-\d{2}$/);
    assert.ok(task.title && !/\bREQ-\d/.test(task.title), `${task.id}'s title ends before its requirement: "${task.title}"`);
    assert.ok(task.section, `${task.id} stands under a group's heading`);
  }

  assert.deepEqual([...new Set(read.map((task) => task.section))],
    ['Dependencies and security', 'Data', 'Logic', 'Entry points', 'Experience', 'Languages', 'Finish']);
  assert.ok(lines.every((line) => line.includes('- [ ] ')), 'no box is ticked: a task\'s state is kept beside the plan');
});

test('the plan template names what a build depends on: the spec\'s version, the test suite and a table of tests', () => {
  const plan = template('plan');

  assert.match(plan, /^\*\*Spec:\*\* version <n>/m);
  assert.match(plan, /^\*\*Test suite:\*\* `<Suite>`/m);

  for (const heading of ['## Summary for approval', '## Deletions and rewritten tests', '## Tasks', '## Tests']) {
    assert.ok(plan.includes(`\n${heading}\n`), heading);
  }
});

test('the plan template\'s delete and change lines, filled in, let exactly what they name be deleted or rewritten', () => {
  const forms = template('plan').split('\n').filter((line) => /^(Delete|Change|Remove) /.test(line));

  assert.deepEqual(forms, [
    'Delete <kind> <name>: <reason>',
    'Delete test <suite> / <test>: <reason>',
    'Delete test suite <suite>: <reason>',
    'Change test <suite> / <test>: <reason>',
    'Change test suite <suite>: runs as <user>, <reason>',
    'Remove dependency <module>: <reason>',
  ]);

  const fill = (line, values) => line.replace(/<([^>]+)>/g, (whole, key) => values[key] ?? whole);
  const artifact = fill(forms[0], { kind: 'Entity', name: 'OrderLine', reason: 'merged into Order' });
  const removed = fill(forms[1], { suite: 'Fees', test: 'AC-3.1 fee of a Gold customer', reason: 'the fee is gone' });
  const suite = fill(forms[2], { suite: 'Discounts', reason: 'discounts are gone, Rates stays' });
  const rewritten = fill(forms[3], { suite: 'Fees', test: 'AC-3.2 fee of a Silver customer', reason: 'the fee is a rate now' });
  const user = fill(forms[4], { suite: 'Fees_AsClerk', user: 'clerk@example.test', reason: 'the clerk before left' });
  const dependency = fill(forms[5], { module: 'Billing', reason: 'nothing uses Billing or Pricing' });
  const plan = ['## Deletions and rewritten tests', artifact, removed, suite, rewritten, user, dependency].join('\n');

  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine'), true);
  assert.equal(namesForDelete(plan, 'Flow', 'OrderLine'), false, 'the line names an entity, not a flow of that name');
  assert.equal(namesForDelete(plan, 'Entity', 'Order'), false, 'the reason names nothing');
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.1 fee of a Gold customer'), true);
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.1 fee'), false, 'a test is named by its whole name');
  assert.equal(namesForDelete(plan, 'test', 'Rates / AC-3.1 fee of a Gold customer'), false, 'and with its suite');
  assert.equal(namesForChange(plan, 'test', 'Fees / AC-3.2 fee of a Silver customer'), true);
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.2 fee of a Silver customer'), false, 'a test to change isn\'t one to delete');
  assert.equal(namesForChange(plan, 'test', 'Fees / AC-3.1 fee of a Gold customer'), true, 'what the plan gives up it lets be changed');
  assert.equal(namesForDelete(plan, 'test suite', 'Discounts'), true);
  assert.equal(namesForDelete(plan, 'test suite', 'Rates'), false, 'the reason names no suite');
  assert.equal(namesForDelete(plan, 'test suite', 'Fees'), false, 'a line for one of its tests lets no suite go');
  assert.equal(namesForDelete(plan, 'test', 'Discounts / AC-1.1 a discount'), false, 'a suite\'s line lets it go whole, not a test of it alone');
  assert.equal(namesForChange(plan, 'test suite', 'Fees_AsClerk'), true, 'the line lets the suite get another user');
  assert.equal(namesForChange(plan, 'test suite', 'Fees'), false, 'and no other suite: a line for one of its tests isn\'t the suite\'s');
  assert.equal(namesForDelete(plan, 'test suite', 'Fees_AsClerk'), false, 'a suite that gets another user isn\'t one to delete');
  assert.equal(namesForChange(plan, 'test', 'Fees_AsClerk / AC-4.2 a clerk is refused'), false, 'nor are its tests to be rewritten');
  assert.equal(namesForDelete(plan, 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete(plan, 'dependency', 'Pricing', true), false);
  assert.equal(namesForDelete(plan, 'dependency', 'Billing'), false, 'a dependency is removed, and only its removal reads "Remove"');
});

test('a solution\'s plan template groups its tasks by module, and its lines name their module as the Server reads them', () => {
  const plan = template('plan-solution');
  const read = tasks(plan);
  const lines = plan.split('\n').filter((line) => /^\s*[-*] \[/.test(line));

  assert.ok(read.length >= 10, 'the template shows tasks in several modules');
  assert.equal(read.length, lines.length, 'every checkbox line of the template is a task');
  assert.deepEqual(read.map((task) => task.id), [...read.map((task) => task.id)].sort(), 'in the order of their ids, across the modules');
  assert.ok(lines.every((line) => line.includes('- [ ] ')), 'no box is ticked');

  for (const task of read) {
    assert.match(task.id, /^T-\d{2}$/);
    assert.ok(task.title && !/\bREQ-\d/.test(task.title), `${task.id}'s title ends before its requirement: "${task.title}"`);
    assert.ok(task.section, `${task.id} stands under a group's heading`);
  }

  // A group is a module and a layer, the module that is used first: the common one, the feature, the experience, the
  // analytics module that measures them.
  const groups = [...new Set(read.map((task) => task.section))];
  const modules = [...new Set(groups.filter((group) => group !== 'Finish').map((group) => group.match(/^(<[a-z]+>): \S/)?.[1]))];

  assert.deepEqual(modules, ['<common>', '<feature>', '<experience>', '<analytics>']);
  assert.equal(groups.at(-1), 'Finish');

  // Every task but the last says which module it works in.
  for (const task of read.filter((one) => one.section !== 'Finish')) {
    assert.match(task.title, /`<(common|feature|experience|analytics)>`|access zone `<Zone>`/, `${task.id} names its module`);
  }

  assert.match(plan, /^\*\*Spec:\*\* version <n>/m);
  assert.match(plan, /^\*\*Modules:\*\* /m);
  assert.match(plan, /^\*\*Test suite:\*\* `<Suite>`/m);

  for (const heading of ['## Summary for approval', '## Modules to create', '## Deletions and rewritten tests', '## Tasks', '## Tests']) {
    assert.ok(plan.includes(`\n${heading}\n`), heading);
  }

  assert.match(plan, /`ValidateSolution`/);

  const forms = plan.split('\n').filter((line) => /^(Delete|Change|Remove|Create) /.test(line));

  assert.deepEqual(forms, [
    'Create module <name>: <reason>',
    'Create experience module <name>: <reason>',
    'Create analytics module <name>: <reason>',
    'Delete <kind> <name> in <module>: <reason>',
    'Delete test <suite> / <test> in <module>: <reason>',
    'Delete test suite <suite> in <module>: <reason>',
    'Change test <suite> / <test> in <module>: <reason>',
    'Change test suite <suite> in <module>: runs as <user>, <reason>',
    'Remove dependency <dependency> from <module>: <reason>',
  ]);

  const fill = (line, values) => line.replace(/<([^>]+)>/g, (whole, key) => values[key] ?? whole);
  const filled = [
    fill(forms[0], { name: 'common', reason: 'what sales and billing share' }),
    fill(forms[1], { name: 'portal', reason: 'the customers\' site' }),
    fill(forms[2], { name: 'insight', reason: 'how the shop does' }),
    fill(forms[3], { kind: 'Entity', name: 'OrderLine', module: 'sales', reason: 'merged into Order' }),
    fill(forms[4], { suite: 'Fees', test: 'AC-3.1 fee of a Gold customer', module: 'billing', reason: 'the fee is gone' }),
    fill(forms[5], { suite: 'Discounts', module: 'billing', reason: 'discounts are gone' }),
    fill(forms[6], { suite: 'Fees', test: 'AC-3.2 fee of a Silver customer', module: 'billing', reason: 'the fee is a rate now' }),
    fill(forms[7], { suite: 'Fees_AsClerk', module: 'billing', user: 'clerk@example.test', reason: 'the clerk before left' }),
    fill(forms[8], { dependency: 'pricing', module: 'sales', reason: 'nothing of sales uses it' }),
  ].join('\n');

  assert.equal(namesModule(filled, 'common', 'Logic'), true);
  assert.equal(namesModule(filled, 'common', 'Experience'), false, 'a logic module isn\'t an experience module');
  assert.equal(namesModule(filled, 'portal', 'Experience'), true);
  assert.equal(namesModule(filled, 'insight', 'Analytics'), true);
  assert.equal(namesModule(filled, 'sales', 'Logic'), false, 'a module a line only mentions isn\'t created');

  assert.equal(namesForDelete(filled, 'Entity', 'OrderLine', false, 'sales', true), true);
  assert.equal(namesForDelete(filled, 'Entity', 'OrderLine', false, 'billing', true), false, 'the line is for sales');
  assert.equal(namesForDelete(filled, 'test', 'Fees / AC-3.1 fee of a Gold customer', false, 'billing', true), true);
  assert.equal(namesForDelete(filled, 'test', 'Fees / AC-3.1 fee of a Gold customer', false, 'sales', true), false);
  assert.equal(namesForChange(filled, 'test', 'Fees / AC-3.2 fee of a Silver customer', 'billing', true), true);
  assert.equal(namesForDelete(filled, 'test suite', 'Discounts', false, 'billing', true), true);
  assert.equal(namesForChange(filled, 'test suite', 'Fees_AsClerk', 'billing', true), true);
  assert.equal(namesForChange(filled, 'test suite', 'Fees_AsClerk', 'sales', true), false, 'the suite of billing, not of sales');
  assert.equal(namesForDelete(filled, 'test suite', 'Discounts', false, 'sales', true), false, 'the suite of billing, not of sales');
  assert.equal(namesForDelete(filled, 'dependency', 'pricing', true, 'sales', true), true);
  assert.equal(namesForDelete(filled, 'dependency', 'pricing', true, 'billing', true), false);

  // The task that creates a module is not its line: the line stands alone, the name before the colon.
  assert.equal(namesModule('- [ ] T-01 Create module `common` (a logic module of `retail`)    REQ-1', 'common', 'Logic'), false);
});

test('the review template names a failing test as a run names it, where the Server reads it for the acceptance', () => {
  const review = template('review');

  assert.ok(review.includes('\n## Failing tests\n'));
  assert.equal(mentions(review.replace('<suite> / <test>', 'Fees / AC-3.1 fee of a Gold customer'), 'Fees / AC-3.1 fee of a Gold customer'), true);
});

test('a delete line over 2,000 characters isn\'t read, so the plan lists a suite\'s tests outside it', () => {
  const line = (length) => 'Delete test suite Fees: '.padEnd(length, 'x');

  assert.equal(namesForDelete(line(2000), 'test suite', 'Fees'), true);
  assert.equal(namesForDelete(line(2001), 'test suite', 'Fees'), false);

  for (const name of ['plan', 'plan-solution']) {
    assert.match(template(name), /2,000\s+characters at most/, name);
  }
});

test('a suite that didn\'t run is named alone, and the templates say so beside the totals', () => {
  assert.equal(mentions('Fees_AsClerk: its user is deactivated', 'Fees_AsClerk'), true);
  assert.equal(mentions('AC-4.2 a clerk is refused: its user is deactivated', 'Fees_AsClerk'), false, 'its tests\' names don\'t name it');

  assert.match(template('review'), /didn't run[^>]*named alone, `<suite>`/);
  assert.match(template('acceptance'), /^\*\*Acceptance run:.*\*\*Suites not run:\*\*/m);
});

test('a plan\'s table of tests says who each test runs as, so the owner approves it, and each row fills its columns', () => {
  for (const name of ['plan', 'plan-solution', 'spec']) {
    const plan = template(name);
    const rows = plan.split('\n## Tests\n')[1].split('\n## ')[0].split('\n').filter((line) => line.startsWith('|')).map((line) => line.split('|').length);

    assert.match(plan, /^\|.* Test \| Runs as \|/m, name);
    assert.equal(new Set(rows).size, 1, `${name}: every row has the header's columns`);
  }
});

test('the spec template ends with a quick change\'s tasks and deletions, which the Server reads from the spec', () => {
  const spec = template('spec');
  const tail = spec.slice(spec.indexOf('\n## Tasks\n'));

  assert.ok(tail.length > 1 && tail.length < spec.length, 'the tasks come last');
  assert.deepEqual(tasks(spec), [{ id: 'T-01', title: '<task>', section: null }]);
  assert.match(tail, /^\*\*Test suite:\*\* `<Suite>`/m);
  assert.ok(tail.includes('\n## Deletions and rewritten tests\n') && tail.includes('\n## Tests\n'));
});

test('a template\'s only boxes are a plan\'s tasks, all empty: a decision and a task\'s state are the Server\'s', () => {
  for (const name of ['request', 'spec', 'plan', 'plan-solution', 'review', 'acceptance']) {
    const text = template(name);
    const boxes = text.split('\n').filter((line) => /^\s*[-*] \[.?\]/.test(line));

    assert.equal(boxes.length, tasks(text).length, `${name}: a box that isn't a task, such as one to tick for a decision`);
    assert.ok(boxes.every((line) => /^\s*- \[ \] /.test(line)), `${name}: a ticked box`);
    assert.doesNotMatch(text, /\r/, `${name}: LF line endings`);
  }

  for (const name of ['request', 'review', 'acceptance']) {
    assert.deepEqual(tasks(template(name)), [], `${name} has no tasks`);
  }
});
