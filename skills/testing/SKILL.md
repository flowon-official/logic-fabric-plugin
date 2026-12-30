---
name: testing
description: How to design, write and run the tests of a Logic Fabric module - suites and tests (steps, assertions, cleanup), test data, stubs for what a run calls outside the module, generated tests, agent evaluation scenarios, access tests and personas, the cases each artifact kind needs, and when a change is done. Use when designing tests in the plan stage, writing and running them in build, or judging whether a change is done.
---

# Testing Logic Fabric changes

A module's tests belong to the module: they are **suites** of **tests** kept on the Server with it, edited by
people in Test Center, and run in the module's **design environment**, on its real stores. Never against a
production environment. Every acceptance criterion traces to at least one test. The test tools, like every module
tool, name the module they work on in their `module` argument: the folder's module or, in a solution's change, the
module whose tests they are (the `authoring` skill). A suite tests the module it is kept in: it is written and run
in the module that holds the artifact a test calls.

Tests are **designed** in the plan stage, from the spec's acceptance criteria, so the owner approves them with the
plan (its "Tests" table: each test's name, the data it makes, what it calls, what it expects, its stubs). They are
**written** in the build, right after the artifact they test exists: the Server refuses a suite the Engine couldn't
run, so a test can't name a flow that isn't there yet.

## A change's suite

- One suite per change, named from the change's number and title: change 12, "Order approval", gives
  `Change12_OrderApproval` (a letter or `_`, then letters, digits or `_`). The plan's header names it. Its display
  name is the change's title.
- **A solution's change has that suite in each module it edits**, under the same name: a test goes in the suite of
  the module that holds the artifact it calls. What a common module gained is tested there, not only through the
  feature module that uses it; what a feature module does with it is tested in the feature module, where the
  common module's artifact runs for real (stub what leaves the solution, not a module of it).
- A test's **name starts with the acceptance criteria it proves**: `AC-3.1 Gold order is approved`,
  `AC-4.2 AC-4.3 A clerk can't approve`. A test that proves none (a boundary, an error path the criteria don't
  name) starts with the artifact: `ApprovalLevel boundary at 1000`. Names are unique in the suite.
- Earlier changes' suites are the module's regression set. They stay, and they keep passing: a change edits or
  removes one of their tests only when its approved plan says so (`Delete test <suite> / <test>: <reason>`,
  `Change test <suite> / <test>: <reason>`), and deletes one of their suites only by
  `Delete test suite <suite>: <reason>`: the Server holds `DeleteTest`, `DeleteTestSuite`, `UpdateTest` and a
  `SaveTestSuite` that leaves a test out or says it otherwise to that. Tests generated again for an artifact follow
  the artifact.

## A test

Knowledge base topic `17-tests` has the exact shape; `04-flows` the steps and `02-expressions` the assertions.

```json
{ "name": "AC-3.1 Gold order is approved", "description": "...", "timeoutSeconds": 60,
  "steps": { "actions": {
    "CreateOrder": { "type": "<a save step>", "...": "an Order: tier Gold, total 1200, number TST-<unique>" },
    "Approve": { "type": "flow:runLogicFlow", "flowId": "<Module>:ApproveOrder", "inputBindings": { "...": "..." } } } },
  "assertions": [ { "expression": "<Approve#output:status = Approved>", "message": "Gold orders are approved" } ],
  "cleanup": { "actions": { "DeleteOrder": { "...": "the order CreateOrder made" } } },
  "stubs": [], "stubPolicy": "strict" }
```

- **Steps** are ordinary flow steps (no Set output, no Raise error). They make the data the logic reads, call what
  is tested (`block:runLogicBlock`, `flow:runLogicFlow`, `flow:runLogicAgent`, `bpm:startProcess`...) and leave its
  results as `<step>#output:<name>`.
- **Assertions** are Boolean expressions over those results. An expected failure is asserted on `test#errorCode`
  and `test#errorMessage`; a failure no assertion reads puts the test in Error.
- **Data.** Nothing is cleaned up but by the test itself: its `cleanup` steps, which run after the assertions
  however the test went, and `"cleanUpCreated": true` (on the suite, or on a test), which deletes the relational
  records its steps created, the newest first. Documents, graph nodes, files and what a process the test starts
  creates are only removed by cleanup steps. A cleanup step that may rightly fail (deleting what a test that
  stopped early never made) is marked `"continueOnError": true`; any other failing cleanup step puts a passed test
  in Error. Every record a test makes starts its key or name with `TST` (or the prefix the spec names), so test
  data is told apart, and is unique per run (a new Guid or the current time in the value). Never count on a store
  being empty.
- **Steps every test shares** go in the suite's `beforeEach` (`{ "actions": { ... } }`): they run before each
  test's own steps, in its context; step names are unique across both.
- **Stubs** answer for what the run calls outside the module: `restApi`, `graphqlApi`, `mcp`, `http`, `agent`,
  `notification`, and `flow` or `block` to isolate what is tested. Write a change's tests `strict`: an unstubbed
  call fails the step instead of reaching a real system. Assert how a stub was called with `test#stub:<name>#count`
  and `#requests`. Stubs don't reach a process a test starts.
- **What a test step can't do.** It can't find or complete a user task, and `bpm:startProcess` answers no instance
  id: a process is tested by starting it and reading back what it wrote (a `control:delay` first), its tasks by
  the flows behind them, and a process a test starts stays in the design environment. It can't make a File value,
  and nothing stubs a document extraction or counts a published event (assert the handler's effect). It can't
  call an API path, an MCP tool, a job's schedule or a journey. Design no test the grammar can't write: check it by
  hand, as below.
- **Checked by hand.** An acceptance criterion no test step can reach (a page, a journey, a user task completed, an API
  path called from outside, a document extracted) is still proved: by a person, in the design environment (Studio's
  preview, the Workbench, the debugger). The plan lists each under `## Checked by hand` - the criterion, why no test
  reaches it, the steps, what to expect, who does it -, so the owner approves it with the plan, and a task checks them
  before the last run. What **is** testable behind it (the page's flows and queries, the process's flows) is still
  tested. The result is a note on the change, and the evidence in the acceptance; one not made goes under "Not run"
  there. A criterion a test could prove is never put here.

## Writing and running

- `AddTest(suiteName, testJson)` adds a test (and creates the suite); `UpdateTest` replaces one; `SaveTestSuite`
  saves a whole suite at the version read (`baseVersion` 0 for a new one): write back everything `GetTestSuite`
  answered beside the tests (in the metadata `stubs`, `beforeEach`, `cleanUpCreated`; as arguments `displayName` and
  `description`), or the suite loses it. Only `runAs` stays when it is left out; `"runAs": null` clears it.
  `SetTestSuiteRunAs(suiteName, runAs?)` sets the user a suite runs as, or clears it, and leaves its tests alone.
  `DeleteTest` takes one test out and leaves its suite, even empty. `DeleteTestSuite(suiteName)` deletes a suite with
  every test in it: only when the user asks for it - in a change, by its line in the approved plan -, after saying
  which tests go with it (`GetTestSuite`), never because its tests fail. If the Server has no `DeleteTestSuite`, a
  person deletes the suite in the Test Center: the change doesn't record that, so add a note of it (`AddChangeNote`),
  list it under "Deleted" in the acceptance document, and run every suite again. All of these are changes to the
  module: in a change, the Server takes them in the build stage, and lists the suites and tests the change wrote on
  it.
- `RunTestSuites(suiteNames?, testNames?, runAs?)` runs them in the design environment (starting it when needed),
  each suite as its own user unless `runAs` names one for the whole run ("Access tests and personas" below), and
  returns each test's outcome and failing assertions; `GetTestRuns` the latest runs. In a change, the Server takes a
  run in build, review and acceptance, and keeps its totals on the change: the latest run's, so a run of a few tests
  is followed by a run of everything before the review and before the acceptance.
- **Coverage.** A run answers what its tests reached: each flow, block, process and query touched, with what was
  not reached in it, and the names of those no test touched (`untouched`). After a run of everything, read
  `untouched`: an artifact of the change that is listed there has no test, which is a test to write or a line under
  "Not run" in the acceptance document. A run of a few tests says nothing about the rest.
- **Generated tests.** `GenerateTests(<block or flow>)` writes tests from the artifact's own rules into
  `Generated_Blocks` or `Generated_Flows`: every row, branch and boundary of a block; every branch, raised error and
  external answer of a flow, strictly stubbed. Run it for each block and flow a change makes or changes, read what
  it reports instead of testing (a row no input reaches, inputs no row matches: tell the owner), then run the suite.
  Generated tests check that the artifact does what it says; the change's own suite checks that it does what the
  spec says. Both are needed.
- **A run saved as a test**: `CreateTestFromRun` turns a run the owner did in the debugger into a regression test.
- **Logic agents**: `GenerateEvaluationScenarios(<agent>)`, write each draft's input as `17-tests` says, then
  `SaveEvaluationScenarios`. They run in the agent's evaluations, not with `RunTestSuites`.

**A failing test may be a defect in the logic, not in the test.** Report it with the expected and actual values and
fix the artifact. Never change an assertion, weaken a stub or delete a test so that a run passes. If the test itself
is wrong (it contradicts the spec), that is a plan amendment the owner approves.

## Access tests and personas

An entry point's execution policy has two parts, and each is tested:

- **The condition** (the business rule): a test where it holds, and one where it doesn't, expecting its error code.
  These run as a user who is allowed.
- **The authorization** (who may run it): an allowed caller succeeds, and a refused caller gets the authorization
  error and nothing changes. The refused caller is a **persona** the spec names (its Security section: the
  principal of the design environment that stands for it). Put these tests in a suite of their own per persona,
  `<Suite>_As<Persona>`, and give that suite the persona's user (below). The review reports an access rule no test
  has exercised.

**Each suite has its own user**, the suite's `runAs`: set it with `SetTestSuiteRunAs` as soon as the suite exists, and
every run that names no one, in the Test Center or here, runs the suite as them. So one run of everything
(`RunTestSuites` with no names and no `runAs`) runs each persona's suite as its persona. The plan says who each suite
runs as (the "Runs as" column of its "Tests" table), so the owner approves it.

- **Name the user exactly**: their whole name, email or id, as the design environment lists them. A part of a name
  isn't enough. Prefer the email: two users may share a name, and a user removed and made again has a new id.
- **Read the answer.** `SetTestSuiteRunAs` and `SaveTestSuite` save the user you name even when there is no such active
  user, and say so in a `Warning:`. A user still to be made (a `Console:` task) may be named already; correct any other
  name it warns of. "Wasn't checked" means the environment wasn't running or didn't answer: the next run checks it.
- **A person may change it** in the Test Center (the suite's Details, Run As). Read what it is before you change a
  suite (`GetTestSuite`: `suite.runAs`), and don't put back the one you remember.
- **The user of an earlier change's suite is the owner's to change**: another user proves another access rule. Set,
  replace or clear it only when the approved plan has a line for it under `## Deletions and rewritten tests`,
  `Change test suite <suite>: runs as <user>, <reason>`, and only to the user that line gives. The Server refuses it
  without the line (`RewriteNotListed`), but doesn't compare the user; an older Server refuses neither, so hold to it
  yourself.
- **`runAs` on a run replaces every suite's own user** for that run. Give it only to try one suite as someone else,
  never on a run of everything: the other personas' suites would run as the wrong user and fail.
- **Running as a user needs the module's Run As right**, which a person grants in the Console.
- **A suite whose user can't be used doesn't run**, and its result says why; the others still run. Never clear `runAs`
  or name another user on your own to get past it, and don't pretend. By what the result says:
  - *The environment couldn't be asked who the user is*: run the suite again; nothing is wrong with the user.
  - *Several users have the name*: ask the owner which one, and name them by email.
  - *You don't have the Run As right*: ask the owner to have it granted in the Console.
  - *Deactivated, or gone*: ask the owner to reactivate the user, or to make them again with the same groups, roles and
    access zone (a suite that names the old id then needs the new user's email).
  - *Gone for good*: the owner names a replacement who holds the same groups and roles, in the same access zone. The
    owner sets them in the Test Center (the suite's Details, Run As), or you do with `SetTestSuiteRunAs` - for an
    earlier change's suite, once its line is approved (above). Clearing `runAs` is no replacement: the suite would run
    as no one.

  After any of these, run every suite again. The suites of earlier changes need it too: a user who left stops
  their suite in every later change's run.
- **A suite that didn't run counts as failing, by its name alone.** It has no tests in the result, so the Server names
  it `<suite>`, not `<suite> / <test>`, and refuses the review and the acceptance (`ChangeTestsFailing`) until it is
  named. If the owner chooses to go on without it, name `<suite>` with why in the note of `SetChangeStage review` and
  under the review's `## Failing tests`; an `AddChangeNote` alone doesn't count. List its tests (`GetTestSuite`) under
  "Not run" in the acceptance document.
- **The totals leave it out**: it counts as 0 of 0 tests, so "40/40 passed" may hide a suite that didn't run. Read each
  suite's result, and wherever you give the totals, say how many suites didn't run and which.
- **A release needs these users too**: its test gate runs each published suite as its own user, so one deactivated after
  the acceptance can fail the release.
- **A Server without `SetTestSuiteRunAs`** has no user per suite: run each persona's suite on its own with `runAs`, and
  in the run of everything name the tests that fail for running as no one where the owner reads why (the move's note,
  the review's `## Failing tests`), with the run made as the persona that passed.

**A suite with no user, in a run that names none, runs as no one**, whoever started it: an entry point that demands
a permission, a role or a signed-in caller refuses the test's call (`AuthorizationDenied`), and
`value:actingPrincipal` is null. Only what asks for no one's rights (a rule block, an open flow) passes that way. So
a module with access rules needs, in its design environment, a user who holds its roles (Console work: say so in the
spec's Security section and ask the owner for that user with the personas'), and each of its suites,
`Generated_Flows` among them, names that user or a persona's as its `runAs`. Each of these users is made in an
access zone, the one its persona comes through - of the module, or of the module of its solution that holds the
zones: the plan creates the zone before the `Console:` task that makes the users, or no user can be made.

## Designing the cases

| Kind | Cases you need |
|---|---|
| Formula block | each output, missing values, boundaries |
| Decision table | every row hit, the row that catches the rest, each boundary on both sides, first-match order |
| Decision tree | every leaf |
| Validation, validation set | each message triggered once, plus one all-valid case |
| Flow | the happy path, each condition and switch branch, each raised error, what it writes read back, each external call's failure (stubbed) |
| Business process | a start that runs to its first wait or its end, read back from what it wrote; the flow behind each service task and each user task's outcome, by that flow's tests; the paths through its gateways, its timers and its tasks completed: checked by hand (a test step can't complete a task) |
| Query, search query | rows that match and rows that don't, its precondition |
| Event definition and handler | publishing produces the handler's effect |
| Job | its flow run twice does the work once |
| API operation, MCP tool | the flow or query behind it by its own tests; one call through the operation where a test step can make it, else checked by hand |
| External API, MCP server, agent | each operation used, stubbed: a success, an error answer, unreachable |
| Logic agent | evaluation scenarios: a task per capability, each "never" rule tempted, limits on and over |
| Execution policy | the condition true and false; an allowed and a refused caller (above) |
| Access zone, capability set | a caller of the zone reaches what its sets expose and is refused what they don't: a persona suite run as a user of the zone; what a test step can't reach, checked by hand |
| Knowledge source | a search that finds what was put in, and one that finds nothing |
| Document extractor | a sample document gives the fields expected (stubbed: the model's answer), and an unreadable one fails as declared |
| Page, experience | the flows, queries and blocks behind them by their own tests; the page itself checked by hand in the design environment, and by the review |
| Business metric | the flow that records it runs through its record step (a test's run records nothing, but is refused what any run is: a missing currency, a value outside its list) |
| Outcome, capability, dashboard | `ValidateModule` and the review: they run nothing and hold no figure a test could read |
| Something moved to a common module | its tests moved with it to that module's suite; every module that used it still passes its own suites |
| Removal (a delete in the plan) | what referenced it still works; its tests are removed by plan lines, not left failing |

## A change is done when

1. A clean run of the change's suite, the generated suites for what it touched and every earlier suite passes
   (`RunTestSuites` with no names runs them all). The Server takes the move to the review, and the request for
   the acceptance, only after such a run made since the last edit, each test that still fails named where the
   owner reads why. For a solution's change that is a run of everything **in each module it edited**, made since
   that module last changed: `GetChange` lists them (`tests.modules`), with `toRun` on one that still needs its run.
2. The acceptance document shows every requirement with its acceptance criteria, and every criterion with passing
   tests; what wasn't run is listed with the reason.
3. `ValidateModule` reports nothing for each module the change edited, and - when the module is in a solution with
   others - `ValidateSolution` answers `valid` with no module left unvalidated.
4. The review has no open blocker or major finding.
5. Every task is done; one still blocked is said in the acceptance document, with what blocks it.
6. The owner has seen the acceptance run's evidence and accepted the change, in the Console.
