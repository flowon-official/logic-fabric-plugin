---
name: artifacts
description: How to read, create and change the artifacts of a Logic Fabric module with the authoring server's tools - reading by name and part, JSON Patch with revisions, items and their ids, process nodes, imports from the design environment, the build order, validation, and which knowledge base topic documents each kind. Use when writing a plan's tasks or building them.
---

# Building a module's artifacts

A module is its artifacts: each is a JSON document, `{ kind, name, revision, displayName, description, metadata }`,
whose `metadata` has the kind's own shape. The Server's **knowledge base** documents every shape and is the only
grammar: read it through the authoring server (`GetArtifactSchema`, `ReadKnowledgeBaseTopic`,
`SearchKnowledgeBase`); this skill only says how to use the tools. Every tool here but the knowledge base's takes
the module it works on as its `module` argument: the folder's module (the `authoring` skill).

## Kinds and where they are documented

| Kinds | Knowledge base topic |
|---|---|
| The module itself, dependencies, how one artifact refers to another | `01-app-structure` |
| Expressions (conditions, formulas, bindings) | `02-expressions` |
| `Block`: Formula, DecisionTable, DecisionTree, Validation, ValidationSet | `03-blocks` |
| `Flow`: inputs, outputs, errors, steps, the execution policy | `04-flows` |
| `BusinessProcess`: nodes, events, gateways, user tasks, transitions, variables, run-as | `05-bpm-process` |
| `DataModel` (Relational, Documents, Graph), `Entity`, `GraphNode`, `RelationshipType`, `Relationship`, `Query`, `DataType`, `InputType`, `ValueSet`, `FullTextModel`, `FullTextIndex`, `SearchQuery` | `06-data-model` |
| `Permission`, `Role`, `Group`, `Service`, `Notification`, `ApiNode` and its operations | `07-security-notifications-api` |
| `McpTool`, `LogicAgent`, `ExternalRestApi`, `ExternalGraphQLApi`, `FileModel`, `FileType`, `Job`, `EventDefinition`, `EventHandler`, `Configuration`, `Resource`, `Recipe` | `10-integrations-and-services` |
| `Persona`, `Journey`, `View`, `Experience`: an experience module's, never a logic module's | `11-journeys` |
| `Page`, `Component`, `StyleSheet`: an experience module's | `18-pages` |
| `AccessZone`, `CapabilityTag`, `CapabilitySet`, `KnowledgeSource`, `DocumentExtractor`, `SecurityLogicAgent`, `ExternalMcpServer`, `ExternalAgent` | `13-access-and-ai-artifacts` |

`ListArtifacts` gives the kinds this module has. Read `08-gotchas-and-unknowns` once per build: it lists the rules
that are easy to invert.

## Reading

- `ListArtifacts(kind?)`: id, kind, name, display name and parent of each artifact. The tools that take an id
  (`DeleteArtifact`, `ValidateArtifact`, the item and process tools) take it from here.
- `ReadArtifact(name, path?)`: the artifact as JSON, with its `revision`. `path` is a JSON Pointer
  (`/metadata/flow/actions/Approve`): read a large flow or process a part at a time. When artifacts of several
  kinds share a name (a role and a group, a flow and its API path), the name alone is refused, naming the kinds:
  write `<kind>:<name>` (`Role:Approver`), in `PatchArtifact` and `ReplaceArtifact` too.
- `GetArtifactSchema(kind)`: the knowledge base's own sections for that kind, an outline of one the module has, and
  which of its parts are items.
- `GetArtifactDependants(artifactId)`: what references it. Read it before changing a signature or deleting.
- The module's draft isn't kept as files here: read through the server, by kind when you need many artifacts at
  once. Pulling the module to files and pushing them back is not part of this workflow.

## Creating

`CreateArtifactOfKind(kind, name, displayName, description?, metadataJson?, ...)` makes an artifact from its
metadata and returns its id. Its `displayName`, and every display name inside its metadata (properties, inputs,
outputs, values), is in Title Case (`Order Number`, `Date of Birth`; the authoring skill's rules). Read `GetArtifactSchema(kind)` first. An entity, graph node, relationship type,
relationship or query needs `dataModelName`; a full-text index or search query `fullTextModelName`; a file type
`fileModelName`; an API node may go under another (`parentNodeId`).

External REST and GraphQL APIs, MCP servers and agents are **imported**, never created: `ListImportSources(kind)`,
`GetImportPreview`, then `ImportExternalArtifact`. They come from instances the module's design environment binds;
only one that is `Ready` can be imported. An existing database's tables come in as an unmanaged data model:
`ListDataSourceTables`, then `ImportDataModelTables`. A refresh (`RefreshExternalArtifact`, `RefreshDataModel` after
`GetDataModelRefreshPreview`) can remove what the source no longer has: the plan says so, and removals are confirmed
with the owner.

## Changing

1. `ReadArtifact` and note its `revision`.
2. `PatchArtifact(name, patchJson, baseRevision)`: a JSON Patch (RFC 6902: `add`, `remove`, `replace`, `move`,
   `copy`, `test`, each by a JSON Pointer path) over what `ReadArtifact` gave: `/displayName`, `/description`,
   `/tags`, `/organization`, `/metadata/...`. Or `ReplaceArtifact(name, bodyJson, baseRevision)` with the whole
   `{ displayName?, description?, tags?, organization?, metadata }`; prefer a patch for a small change to a large
   artifact.
3. Read the answer: the new revision, the item operations it ran, and any errors left to fix.

What the server does for you: an expression or a step without an `id` gets one; in a process, the text
`"@<node name>"` becomes that node's id; changes to an artifact's items inside a patch (properties, arguments,
errors, values, API operations, data fetchers) are saved as the item operations Studio would send. What it refuses
comes back as `{ path, code, message, hint }`: `StaleRevision` (read again), `ManagedByItemTools` (use the item tool
the hint names), `ItemRefused` (an item operation failed; the hint says what was already made: read again, then send
the rest). `dryRun: true` shows what would change without writing.

**Steps run in the order they are stored.** A flow's `actions` (and an iterator's or a branch's own) is an object
whose member order is the order of execution. A patch keeps every step where it is and puts a step it adds last. To
put a step anywhere else, `replace` that `actions` object with its steps in the order wanted (the order sent is the
order saved; `dryRun` lists it under `wouldChange.reordered`). After changing a flow, check that no step reads what
a later step declares: `ValidateArtifact` reports it as "Object ... is not resolved".

**Items by hand.** `AddArtifactItem`, `UpdateArtifactItem` and `DeleteArtifactItem` take the artifact's **id** (from
`ListArtifacts`) and a `collection` (`property`, `inputArgument`, `outputArgument`, `error`, `dataFetcher`,
`apiOperation`, `value`); an item's own id is in `ReadArtifact`. `UpdateExecutionPolicy(artifactId, json)` sets who
may run a flow, block, process, MCP tool or agent, and under which condition. Items written in
`CreateArtifactOfKind`'s metadata get their ids then; if the Server answers that an item has no id to change it by,
the artifact is older than that: delete it and create it again as it should be (a delete the plan names, unless the
change created it).

**Capability tags and the organization block** are part of the artifact's JSON, beside `metadata`: `ReadArtifact`
answers `tags` and `organization`, and a patch changes them (`{ "op": "add", "path": "/tags/-", "value":
"<module>:<Tag>" }`). An artifact is created without tags: add them with a patch right after
(`13-access-and-ai-artifacts` has their rules).

**Processes.** `AddProcessNode`, `UpdateProcessNode`, `DeleteProcessNode`, `AddTransition`, `UpdateTransition` and
`DeleteTransition` take the process's id. Declare the process's variables first (a patch to its metadata), then its
nodes, then the transitions between them; a transition whose condition reads an undeclared variable is refused.

**Deleting.** `DeleteArtifact(artifactId)` also deletes the artifact's children (a data model's entities, an API
node's child nodes) and is refused while anything references it; the refusal names what does. In a change, the
Server also refuses a delete the approved plan doesn't name, unless the change created the artifact (authoring
skill, "What the Server holds").

## Tool names in the knowledge base

The knowledge base and the server's own instructions sometimes name tools of the Server's larger, typed tool set.
On this server use:

| They say | Use |
|---|---|
| `GetArtifact`, `Get<Kind>Snapshot`, `GetProcessGraph` | `ReadArtifact` (by name; a part with `path`) |
| `Create<Kind>` (`CreateFlow`, `CreateBlock`, `CreateValueSet`, `CreateRelationalDataModel`...) | `CreateArtifactOfKind` with that kind and the metadata the topic shows |
| `UpdateArtifact` (a merge patch), `AddFlowStep` and other per-part tools | `PatchArtifact` or `ReplaceArtifact` |
| The reference builders | `BuildArtifactReference` writes a reference to an artifact for you, and `ValidateReference` checks one: prefer them to a reference written by hand |
| The expression builders | Write the expression as the JSON `02-expressions` shows; missing ids are filled in |
| The journey drafting tools | `CreateArtifactOfKind` with the body `11-journeys` describes |

Don't ask for a tool this server doesn't list, and don't guess that one exists.

## The order

Knowledge base topic `14-build-order` is the rule. In short: module dependencies; security (permissions, then
roles, then groups and services); value sets; data types and input types; data models, then their entities; queries,
full-text models, file models; configurations, resources, notifications; event definitions; blocks; flows, each with
its steps right away; processes; what runs or exposes them (jobs, event handlers, API nodes, MCP tools, agents,
recipes); then, in the solution's experience module (the `authoring` skill, section 5), its dependency on the logic
module, personas, views and journeys. Within a layer, what another artifact of that layer references comes first. Two artifacts that
need each other: create one without the reference, the other with it, then add the missing reference.

## After each task

1. `ValidateArtifact(artifactId)` for what the task made or changed: nothing reported.
2. The task's tests (testing skill).
3. `UpdateChangeTask` with `done` and what was built, so the change shows it. The Server records the artifacts
   the task created and changed on the change itself.

And once at the end of the build: `ValidateModule`. It builds the module as Studio opens it and reports everything
Studio would warn about; the module isn't done while it reports an error. When the change edited another module of
the solution too, or changed what another of them uses, `ValidateSolution` after it: every module of the solution,
each checked the same way, with the others as they stand.
