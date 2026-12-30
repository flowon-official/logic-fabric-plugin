# Build plan: <title>

**Spec:** version <n> (the approved one) · **Solution:** <solution> · **Design environment:** <name>
**Modules:** <each module the plan edits or creates, the one that is used first: `<common>`, `<feature>`, `<experience>`, `<analytics>`>
**Test suite:** `<Suite>` (this change's tests, in each module it edits)

## Summary for approval
- Modules: <each module, what the plan does in it, and what it depends on; a new module, and why it is one>
- New: <n> entities, <n> blocks, <n> flows, ... · Changed: <artifacts, each with its module> (what references them, in which modules: <...>)
- Shared: <what goes in a common module because several modules use it, and which modules; what moves there from a feature module>
- Data model: <data models, entities and properties added or changed, each with its module>
- Security: <permissions, roles, groups and services added or changed, each with its module>
- Access zones: <the zones the users come through, new or existing, the module each is in, and what each exposes; or "no users">
- Runs on its own once built: <jobs, event handlers, API paths, MCP tools, agents: task IDs>
- Console work: <what only a person can do in the Console, who does it, and the task that waits for it; or none>
- Risks: <...>

## Modules to create
<"None.", or one line for each module the change creates, as the Server reads it: nothing but the kind of module
between the verb and its name. The Server refuses to create a module no line names.>

Create module <name>: <reason>
Create experience module <name>: <reason>
Create analytics module <name>: <reason>

## Deletions and rewritten tests
<"None.", or one line for each artifact, test or dependency the change removes, and for each test of an earlier
change it rewrites, that it didn't create itself. Each on a line of its own: the kind right before the name, as
`ListArtifacts` names it (Entity, Flow, BusinessProcess...), the name whole, then the module it is of, before the
colon; a test with its suite; a suite that goes whole is of the kind "test suite", one line for it and all its
tests. A line is 2,000 characters at most. In a solution's change a line that names no module lets nothing go.>

Delete <kind> <name> in <module>: <reason>
Delete test <suite> / <test> in <module>: <reason>
Delete test suite <suite> in <module>: <reason>
Change test <suite> / <test> in <module>: <reason>
Change test suite <suite> in <module>: runs as <user>, <reason>
Remove dependency <dependency> from <module>: <reason>

## Tasks
<One line for each task: "- [ ] T-01 <title>", then two spaces or more before the requirement it serves. The id is
T-, digits, and at most one small letter (T-07a); each id once, across the whole plan. Leave every box empty: a
task's state is kept beside the plan (`UpdateChangeTask`), and the plan stays the text that was approved. A "###"
heading groups the tasks under it: one group for each module and layer, "<module>: <layer>", the module that is used
first, and in each module the layers in the build order. Every task says in its title which module it works in.>

### <common>: Dependencies and security
- [ ] T-01 Create module `<common>` (a logic module of `<solution>`)                 REQ-1
      Done when: `ListModules` lists it in `<solution>`

- [ ] T-02 Console: the approver of `<common>`                                       REQ-1
      Who and where: <the user who builds this>, on the new module's page, Teams, Approvers, Add Members: <who approves
      this change>. Only the module's creator can approve on it until then, and the change needs an approver of every module
      Depends on: T-01
      Done when: <who approves this change> is in the Approvers team <drop the task when they create the module themselves>

- [ ] T-03 Create permission `<Name>` and add it to role `<Role>` in `<common>`       REQ-4
      Used by: `<feature>` (T-09), `<experience>` (T-13)
      Done when: created, `ValidateArtifact` reports nothing

### <common>: Data
- [ ] T-04 Create value set `<Name>` in `<common>`                                   REQ-1
      Values: <value = label, ...>
      Used by: `<feature>` (T-07)

- [ ] T-05 Create entity `<Name>` in data model `<Model>` (<Relational, Documents or Graph>) of `<common>`   REQ-1
      Properties: <name (Type, required), ...>; keys: <...>; lookups: <only to entities of `<Model>`>
      Depends on: T-04
      Done when: created, `ValidateArtifact` reports nothing

### <feature>: Dependencies and security
- [ ] T-06 Add dependency on module `<common>` to `<feature>`                        REQ-2
      Done when: `GetModuleDependencies` on `<feature>` lists it

### <feature>: Data
- [ ] T-07 Create entity `<Name>` in data model `<Model>` (<Relational, Documents or Graph>) of `<feature>`   REQ-2
      Properties: <name (Type, required), ...; a value set of another module as `ValueSet:<common>:<Name>`>
      Keeps: <the key of a `<common>` record in a plain property: a lookup never leaves its model>
      Depends on: T-04, T-06

### <feature>: Logic
- [ ] T-08 Create block `<Name>` (<Formula, DecisionTable, DecisionTree, Validation or ValidationSet>) in `<feature>`   REQ-3
      Inputs:  <name (Type, required)>, ...
      Outputs: <name (Type)>, ...
      Access: none, internal (called only by T-09 <flow>)
      Tests: AC-3.1, AC-3.2; generated tests (`GenerateTests`)
      Done when: created, validates, its tests pass

- [ ] T-09 Create flow `<Name>` in `<feature>`                                       REQ-4
      Inputs:  <name (Type, required)>, ... · Outputs: <...> · Errors: <CODE: message, ...>
      Uses: `<common>:<Flow>`, `Relational:<common>:<Model>:<common>:<Entity>`
      Access: entry point (<what calls it: API path, MCP tool, job, event handler, process, agent, page>)
              authorization: <permission, as `<common>:<Name>`, or any signed-in principal>
              condition: <business condition>, else <CODE>
      Tests: AC-4.1 (allowed), AC-4.2 (refused, as persona <name>), AC-4.3 (condition: <CODE>)
      Done when: created with its steps, validates, its tests pass

### <feature>: Entry points
- [ ] T-10 Create API path `<path>` with operation `<name>` (runs T-09) in `<feature>`   REQ-4
      Done when: created, `ValidateArtifact` reports nothing

### <experience>: Dependencies and security
- [ ] T-11 Add dependency on module `<feature>` to `<experience>`                    REQ-5
      Done when: `GetModuleDependencies` on `<experience>` lists it

<Access zones whenever the change needs users: a user exists only in an access zone, and signs in through it. A zone
goes in a module that depends on everything it fronts.>
- [ ] T-12 Create capability set `<Name>` and access zone `<Zone>` in `<experience>`   REQ-5
      Selects: <rules by module, kind (api, tool, agent, experience) and tags>
      Sign-in: <required, optional or none>, <standard or strong> · Callers: <people, applications>
      Done when: created, `ValidateArtifact` reports nothing

### <experience>: Experience
- [ ] T-13 Create persona `<Name>`, view `<Name>` and journey `<Name>` in `<experience>`   REQ-5
      Calls: `<feature>:<Flow>` (T-09)
      Done when: created, `ValidateArtifact` reports nothing

- [ ] T-14 Console: the personas' test users in access zone `<Zone>`, and the Run As right   REQ-5
      Who and where: <the owner or an administrator>, in the design environment's Users (workbench users: a name, the
      module's groups and roles; they never sign in, so no sign-in provider is needed): <persona: user, groups and roles>
      Depends on: T-12, T-03
      Done when: each persona's user exists in `<Zone>`, and the Run As right is granted

### <experience>: Pages
- [ ] T-15 Create style sheet `<Theme>` and component `<Card>` in `<experience>`          REQ-5
      Holds: <the tokens, breakpoints and classes; the component's properties and slots>
      Done when: created, `ValidateArtifact` reports nothing

- [ ] T-16 Create page `<Orders>` at `</orders>` for persona `<Name>` in `<experience>`   REQ-5
      Shows: <its data sources, from `<feature>:<Query>` or `<feature>:<Flow>`> · Does: <its actions, running `<feature>:<Flow>`>
      Done when: built with the page tools, `GetPageProblems` reports nothing and no change left a warning

- [ ] T-17 Create experience `<Portal>` in `<experience>`: its menu, start, sign-in and error pages   REQ-5
      Done when: created, `ValidateArtifact` reports nothing

### <experience>: Languages
- [ ] T-18 Translate the texts of `<experience>` into `<language>`                       REQ-5
      Done when: `GetTranslationLanguages` on `<experience>` shows `<language>` with no text untranslated or stale, status `Ready`

<When the change says how results are judged: a metric nothing records yet is made in the logic module above, with the
flow step that records it; leave both groups out otherwise.>
### <analytics>: Dependencies and security
- [ ] T-19 Add dependency on module `<feature>` to `<analytics>`                     REQ-6
      Done when: `GetModuleDependencies` on `<analytics>` lists it

### <analytics>: Outcomes
- [ ] T-20 Create capability `<Name>`, outcome `<Name>` and dashboard `<Name>` in `<analytics>`   REQ-6
      Measures: <`<feature>:<Metric>`, its sum, average or records; or the runs, times or shares of an artifact; or one total over another>
      Better: <higher or lower> · Suggested target: <value, currency and, for a total, the period it is for>
      Done when: created, `ValidateModule` on `<analytics>` reports nothing

### Finish
- [ ] T-21 Check by hand what no test reaches (the table below)                         REQ-5
      Who: <a person, in the design environment> · Depends on: T-17
      Done when: each row of "Checked by hand" has its result in a note

- [ ] T-22 Validate the solution and run every suite of each module edited
      Done when: `ValidateModule` reports nothing for `<common>`, `<feature>`, `<experience>` and `<analytics>`, `ValidateSolution`
      answers `valid` with no module left unvalidated, and a run of every suite passes in each of them

## Tests
<One row for each test, in the suite of the module that holds what it calls. Runs as: the user of the test's suite, a
persona's for `<Suite>_As<Persona>`; "no one" only for what asks for no one's rights.>

| Module | Test | Runs as | Proves | Makes | Calls | Expects | Stubs |
|---|---|---|---|---|---|---|---|
| <feature> | AC-3.1 <what it shows> | <the user's email, or no one> | AC-3.1 | <the data it makes> | <the artifact it calls> | <the result it asserts> | <what it stubs, or none> |

## Checked by hand
<"None.", or one row for each acceptance criterion no test step can reach (a page, a journey, a user task completed, an
outside call). A person checks it in the design environment and says what they saw.>

| Module | Criterion | Why no test reaches it | Steps | Expect | Who |
|---|---|---|---|---|---|
| <experience> | AC-5.1 | <a page: a test step can't open one> | <what to open, as whom, and what to do> | <the concrete result> | <the owner, or a named person> |
