# Build plan: <title>

<The plan of a module's change. A solution's change, which builds in several modules, is planned from the
`plan-solution` template beside this one.>

**Spec:** version <n> (the approved one) · **Module:** <module> · **Design environment:** <name>
**Test suite:** `<Suite>` (this change's tests)

## Summary for approval
- New: <n> entities, <n> blocks, <n> flows, ... · Changed: <artifacts> (what references them: <...>)
- Data model: <data models, entities and properties added or changed>
- Security: <permissions, roles, groups and services added or changed>
- Access zones: <the zones the users come through, new or existing, and what each exposes; or "no users">
- Runs on its own once built: <jobs, event handlers, API paths, MCP tools, agents: task IDs>
- Console work: <what only a person can do in the Console, who does it, and the task that waits for it; or none>
- Risks: <...>

## Deletions and rewritten tests
<"None.", or one line for each artifact, test or dependency the change removes, and for each test of an earlier
change it rewrites, that it didn't create itself. Each on a line of its own: the kind right before the name, as
`ListArtifacts` names it (Entity, Flow, BusinessProcess...), the name whole and before the colon, a test with its
suite; a suite that goes whole is of the kind "test suite", one line for it and all its tests. A line is 2,000
characters at most. The Server refuses a delete or a rewrite no line names.>

Delete <kind> <name>: <reason>
Delete test <suite> / <test>: <reason>
Delete test suite <suite>: <reason>
Change test <suite> / <test>: <reason>
Change test suite <suite>: runs as <user>, <reason>
Remove dependency <module>: <reason>

## Tasks
<One line for each task: "- [ ] T-01 <title>", then two spaces or more before the requirement it serves. The id is
T-, digits, and at most one small letter (T-07a); each id once. Leave every box empty: a task's state is kept beside
the plan (`UpdateChangeTask`), and the plan stays the text that was approved. A "###" heading groups the tasks under
it.>

### Dependencies and security
- [ ] T-01 Add dependency on module `<Module>` <version>                         REQ-2
      Done when: `GetModuleDependencies` lists it

- [ ] T-02 Create permission `<Name>` and add it to role `<Role>`                 REQ-4
      Done when: created, `ValidateArtifact` reports nothing

<Access zones whenever the change needs users: a user exists only in an access zone, and signs in through it.>
- [ ] T-03 Create capability set `<Name>`                                         REQ-4
      Selects: <rules by module, kind (api, tool, agent, experience) and tags; a rule that names a capability waits for it>
      Done when: created, `ValidateArtifact` reports nothing

- [ ] T-04 Create access zone `<Zone>`                                            REQ-4
      Sign-in: <required, optional or none>, <standard or strong> · Callers: <people, applications>
      Trust level: <Internal, TenantControlled, ApprovedCloud or External> · Channel: <web, api, ...>
      Capability sets: `<Name>` · Depends on: T-03
      Done when: created, `ValidateArtifact` reports nothing

- [ ] T-05 Console: the personas' test users in access zone `<Zone>`, and the Run As right   REQ-4
      Who and where: <the owner or an administrator>, in the design environment's Users (workbench users: a name, the
      module's groups and roles; they never sign in, so no sign-in provider is needed): <persona: user, groups and roles>
      Depends on: T-04, T-02
      Done when: each persona's user exists in `<Zone>`, and the Run As right is granted

### Data
- [ ] T-06 Create value set `<Name>`                                              REQ-1
      Values: <value = label, ...>

- [ ] T-07 Create entity `<Name>` in data model `<Model>` (<Relational, Documents or Graph>)   REQ-1
      Properties: <name (Type, required), ...>; keys: <...>; lookups: <...>
      Depends on: T-06
      Done when: created, `ValidateArtifact` reports nothing

### Logic
- [ ] T-08 Create block `<Name>` (<Formula, DecisionTable, DecisionTree, Validation or ValidationSet>)   REQ-3
      Inputs:  <name (Type, required)>, ...
      Outputs: <name (Type)>, ...
      Access: none, internal (called only by T-09 <flow>)
      Depends on: <task IDs>
      Tests: AC-3.1, AC-3.2; generated tests (`GenerateTests`)
      Done when: created, validates, its tests pass

- [ ] T-09 Create flow `<Name>`                                                   REQ-4
      Inputs:  <name (Type, required)>, ... · Outputs: <...> · Errors: <CODE: message, ...>
      Access: entry point (<what calls it: API path, MCP tool, job, event handler, process, agent>)
              authorization: <permission, or any signed-in principal>
              condition: <business condition>, else <CODE>
      Tests: AC-4.1 (allowed), AC-4.2 (refused, as persona <name>), AC-4.3 (condition: <CODE>)
      Done when: created with its steps, validates, its tests pass

### Entry points
- [ ] T-14 Create API path `<path>` with operation `<name>` (runs T-09)            REQ-4
      Done when: created, `ValidateArtifact` reports nothing

<An experience module's change builds its pages under the two groups below; leave them out of a logic module's plan.>

### Experience
- [ ] T-15 Create style sheet `<Theme>` and component `<Card>`                          REQ-5
      Holds: <the tokens, breakpoints and classes; the component's properties and slots>
      Done when: created, `ValidateArtifact` reports nothing

- [ ] T-16 Create page `<Orders>` at `</orders>` for persona `<Agent>`                   REQ-5
      Shows: <its data sources and what reads them: a table, a search box, a pager> · Does: <its actions>
      Done when: built with the page tools, `GetPageProblems` reports nothing and no change left a warning

- [ ] T-17 Create experience `<Portal>`: its menu, start, sign-in and error pages        REQ-5
      Done when: created, `ValidateArtifact` reports nothing

### Languages
- [ ] T-18 Translate the module's texts into `<language>`                                 REQ-5
      Done when: `GetTranslationLanguages` shows `<language>` with no text untranslated or stale, status `Ready`

### Finish
- [ ] T-19 Check by hand what no test reaches (the table below)                         REQ-5
      Who: <a person, in the design environment> · Depends on: T-17
      Done when: each row of "Checked by hand" has its result in a note

- [ ] T-20 Validate the module and run every suite
      Done when: `ValidateModule` reports nothing (and `ValidateSolution` answers `valid`, for a module of a solution
      with other modules), and a run of every suite passes

## Tests
<Runs as: the user of the test's suite, a persona's for `<Suite>_As<Persona>`; "no one" only for what asks for no
one's rights.>

| Test | Runs as | Proves | Makes | Calls | Expects | Stubs |
|---|---|---|---|---|---|---|
| AC-3.1 <what it shows> | <the user's email, or no one> | AC-3.1 | <the data it makes> | <the artifact it calls> | <the result it asserts> | <what it stubs, or none> |

## Checked by hand
<"None.", or one row for each acceptance criterion no test step can reach (a page, a journey, a user task completed, an
outside call). A person checks it in the design environment and says what they saw.>

| Criterion | Why no test reaches it | Steps | Expect | Who |
|---|---|---|---|---|
| AC-5.1 | <a page: a test step can't open one> | <what to open, as whom, and what to do> | <the concrete result> | <the owner, or a named person> |
