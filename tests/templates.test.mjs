// node --test tests/: the plan and spec templates, read as the Logic Fabric Server reads a change's documents. The
// Server takes a plan's tasks and the deletes it allows from the text, so a template that drifts from what it reads
// would have every plan written from it lose its tasks, or have its deletes refused.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mentions, namesForChange, namesForDelete, tasks } from './change-text.mjs';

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
    ['Dependencies and security', 'Data', 'Logic', 'Entry points', 'Finish']);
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
    'Change test <suite> / <test>: <reason>',
    'Remove dependency <module>: <reason>',
  ]);

  const fill = (line, values) => line.replace(/<([^>]+)>/g, (whole, key) => values[key] ?? whole);
  const artifact = fill(forms[0], { kind: 'Entity', name: 'OrderLine', reason: 'merged into Order' });
  const removed = fill(forms[1], { suite: 'Fees', test: 'AC-3.1 fee of a Gold customer', reason: 'the fee is gone' });
  const rewritten = fill(forms[2], { suite: 'Fees', test: 'AC-3.2 fee of a Silver customer', reason: 'the fee is a rate now' });
  const dependency = fill(forms[3], { module: 'Billing', reason: 'nothing uses Billing or Pricing' });
  const plan = ['## Deletions and rewritten tests', artifact, removed, rewritten, dependency].join('\n');

  assert.equal(namesForDelete(plan, 'Entity', 'OrderLine'), true);
  assert.equal(namesForDelete(plan, 'Flow', 'OrderLine'), false, 'the line names an entity, not a flow of that name');
  assert.equal(namesForDelete(plan, 'Entity', 'Order'), false, 'the reason names nothing');
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.1 fee of a Gold customer'), true);
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.1 fee'), false, 'a test is named by its whole name');
  assert.equal(namesForDelete(plan, 'test', 'Rates / AC-3.1 fee of a Gold customer'), false, 'and with its suite');
  assert.equal(namesForChange(plan, 'test', 'Fees / AC-3.2 fee of a Silver customer'), true);
  assert.equal(namesForDelete(plan, 'test', 'Fees / AC-3.2 fee of a Silver customer'), false, 'a test to change isn\'t one to delete');
  assert.equal(namesForChange(plan, 'test', 'Fees / AC-3.1 fee of a Gold customer'), true, 'what the plan gives up it lets be changed');
  assert.equal(namesForDelete(plan, 'dependency', 'Billing', true), true);
  assert.equal(namesForDelete(plan, 'dependency', 'Pricing', true), false);
  assert.equal(namesForDelete(plan, 'dependency', 'Billing'), false, 'a dependency is removed, and only its removal reads "Remove"');
});

test('the review template names a failing test as a run names it, where the Server reads it for the acceptance', () => {
  const review = template('review');

  assert.ok(review.includes('\n## Failing tests\n'));
  assert.equal(mentions(review.replace('<suite> / <test>', 'Fees / AC-3.1 fee of a Gold customer'), 'Fees / AC-3.1 fee of a Gold customer'), true);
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
  for (const name of ['request', 'spec', 'plan', 'review', 'acceptance']) {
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
