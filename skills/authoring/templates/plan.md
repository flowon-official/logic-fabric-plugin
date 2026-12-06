# Build plan: <title>

**Spec:** version <n> (the approved one) · **Module:** <module> · **Design environment:** <name>
**Test suite:** `<Suite>` (this change's tests)

## Summary for approval
- New: <n> entities, <n> blocks, <n> flows, ... · Changed: <artifacts> (what references them: <...>)
- Data model: <data models, entities and properties added or changed>
- Security: <permissions, roles, groups and services added or changed>
- Runs on its own once built: <jobs, event handlers, API paths, MCP tools, agents: task IDs>
- Console work: <what only a person can do in the Console, who does it, and the task that waits for it; or none>
- Risks: <...>

## Deletions and rewritten tests
<"None.", or one line for each artifact, test or dependency the change removes, and for each test of an earlier
change it rewrites, that it didn't create itself. Each on a line of its own: the kind right before the name, as
`ListArtifacts` names it (Entity, Flow, BusinessProcess...), the name whole and before the colon, a test with its
suite. The Server refuses a delete or a rewrite no line names.>

Delete <kind> <name>: <reason>
Delete test <suite> / <test>: <reason>
Change test <suite> / <test>: <reason>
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

### Data
- [ ] T-04 Create value set `<Name>`                                              REQ-1
      Values: <value = label, ...>

- [ ] T-05 Create entity `<Name>` in data model `<Model>` (<Relational, Documents or Graph>)   REQ-1
      Properties: <name (Type, required), ...>; keys: <...>; lookups: <...>
      Depends on: T-04
      Done when: created, `ValidateArtifact` reports nothing

### Logic
- [ ] T-07 Create block `<Name>` (<Formula, DecisionTable, DecisionTree, Validation or ValidationSet>)   REQ-3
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

### Finish
- [ ] T-20 Validate the module and run every suite
      Done when: `ValidateModule` reports nothing, and a run of every suite passes

## Tests
| Test | Proves | Makes | Calls | Expects | Stubs |
|---|---|---|---|---|---|
| AC-3.1 <what it shows> | AC-3.1 | <the data it makes> | <the artifact it calls> | <the result it asserts> | <what it stubs, or none> |
