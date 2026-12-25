---
name: artifacts
description: How to read, create and change the artifacts of a Logic Fabric module with the authoring server's tools - reading by name and part, JSON Patch with revisions, items and their ids, process nodes, imports from the design environment, references to another module's artifacts, the build order inside a module and across a solution's modules, validation, and which knowledge base topic documents each kind. Use when writing a plan's tasks or building them.
---

# Building a module's artifacts

A module is its artifacts: each is a JSON document, `{ kind, name, revision, displayName, description, metadata }`,
whose `metadata` has the kind's own shape. The Server's **knowledge base** documents every shape and is the only
grammar: read it through the authoring server (`GetArtifactSchema`, `ReadKnowledgeBaseTopic`,
`SearchKnowledgeBase`); this skill only says how to use the tools. Every tool here but the knowledge base's takes
the module it works on as its `module` argument: the folder's module or, in a solution's change, the module of the
solution the task names (the `authoring` skill). One call works on one module: an artifact of another module is
read and changed in a call that names that module.

## Kinds and where they are documented

| Kinds | Knowledge base topic |
|---|---|
| The module itself, dependencies, how one artifact refers to another, the module's language and its translations, what an environment binds | `01-app-structure` |
| A solution's modules: what each kind of module holds, what one module may name of another and in which form, where a thing goes, the order across modules | `15-solutions` |
| Expressions (conditions, formulas, bindings) | `02-expressions` |
| `Block`: Formula, DecisionTable, DecisionTree, Validation, ValidationSet | `03-blocks` |
| `Flow`: inputs, outputs, errors, steps, the execution policy | `04-flows` |
| `BusinessProcess`: nodes, events, gateways, user tasks, transitions, variables, run-as | `05-bpm-process` |
| `DataModel` (Relational, Documents, Graph), `Entity`, `GraphNode`, `RelationshipType`, `Relationship`, `Query`, `DataType`, `InputType`, `ValueSet`, `FullTextModel`, `FullTextIndex`, `SearchQuery` | `06-data-model` |
| `Permission`, `Role`, `Group`, `Service`, `Notification`, `ApiNode` and its operations | `07-security-notifications-api` |
| `McpTool`, `LogicAgent`, `ExternalRestApi`, `ExternalGraphQLApi`, `FileModel`, `FileType`, `Job`, `EventDefinition`, `EventHandler`, `Configuration`, `Resource` (a text, a file, a document template), `Recipe` | `10-integrations-and-services` |
| `Persona`, `Journey`, `View`, `Experience`: an experience module's, never a logic module's | `11-journeys` |
| `Page`, `Component`, `StyleSheet`: an experience module's | `18-pages` |
| `BusinessMetric`, and the `metrics:recordMetric` step that records it: a logic module's | `10-integrations-and-services` |
| `Outcome`, `Capability`, `Dashboard`: an analytics module's, never another's | `20-analytics` |
| `AccessZone`, `CapabilityTag`, `CapabilitySet`, `KnowledgeSource`, `DocumentExtractor`, `SecurityLogicAgent`, `ExternalMcpServer`, `ExternalAgent` | `13-access-and-ai-artifacts` |
| The tests of a module | `17-tests` (the `testing` skill) |

A kind is named as `ListArtifacts` names it, which for a few differs from the `type` its file carries and the
knowledge base heads its section with: `BusinessProcess` (a `Process`), `Entity` (a `RelationalEntity` or
`DocumentEntity`), `Query`, `Permission`, `Role`, `Group`, `Service` (`Security...`). There is no kind for a state
machine (a property's `stateMachine`, in `06-data-model`), a calculated property, an entity's own value list (a value
set is an artifact) or an index other than an entity's keys: don't invent one.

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

A `Resource` of type `File` (a logo, an image, a font, a PDF a page links to) is its file and its metadata. Upload the
file first with `UploadResourceFile(fileName, text?, contentBase64?)` - an SVG or another text file as `text`, a binary
one as base64, at most 4 MB - and create the Resource with the metadata it answers (`type`, `extension`,
`contentType`, `size`, `sha256`) as its `metadataJson`. A page names it `asset:<Name>`.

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

**Pages, components and style sheets** are trees of nodes a person can lock in Studio: once one exists it is never
written whole (not `PatchArtifact` on `/metadata/root`, not `ReplaceArtifact` - the Server refuses an agent's whole
edit that changes a locked node) but a part at a time, with the page tools, each call one change the user can undo:

1. `GetPageCatalogue` once: the blocks (`table`, `form`, `searchBox`, `pager`...), the elements, the actions and
   their keys, the targets a data source, a run and a submit name, the shapes of a page's parts and the values its
   keys take. Knowledge base topic `18-pages` has the rest, with recipes for whole pages.
2. `CreatePage(name, displayName, route, template?)`; a component or a style sheet: `CreateArtifactOfKind` with the
   shape `GetArtifactSchema` gives.
3. What a page holds beside its tree - route, parameters, variables, data sources, computed values, personas,
   layout, seo - a component's properties and slots, a style sheet's tokens, breakpoints and classes:
   `AddPageDataSource`, `UpdatePageSetting(page, path, valueJson)` and `RemovePageSetting(page, path)`. A path names
   members, and an item of a list by its key in brackets: `seo/title`, `variables/[query]`, `data/[orders]/sort`,
   `tokens/color.brand`, `classes/[card]/byState/hover`.
4. Its tree: `GetPageOutline` for the nodes' ids, then `AddPageElement`, `AddPageBlock`, `AddPageSection`, the
   `UpdatePageNode*` tools (`Text`, `Property`, `Style`, `Classes`, `Binding`, and `Key` for a node's other keys:
   `hiddenOn`, `styleVariants`, a block's settings), `AddPageNodeAction` (an action is `{ "do": "<kind>", ... }`),
   `MovePageNode`, `DeletePageNode`.
5. Read each answer: a change that leaves a warning - a button a screen reader can't name, an image without `alt`, a
   data source a persona can't read - says it after what it did. Fix it in the same task. At the end of a page,
   `GetPageProblems`: nothing reported.

A node locked in Studio, and what is under it, is the user's: the tools and the Server refuse to change it. Leave
it, and say so if the task needs it changed: the user unlocks it in Studio. Personas, journeys, views and
experiences are written as JSON like the other kinds (`11-journeys`).

**Deleting.** `DeleteArtifact(artifactId)` also deletes the artifact's children (a data model's entities, an API
node's child nodes) and is refused while anything references it; the refusal names what does. In a change, the
Server also refuses a delete the approved plan doesn't name, unless the change created the artifact (authoring
skill, "What the Server holds").

## Tool names in the knowledge base

The knowledge base and the server's own instructions sometimes name tools of the Server's larger, typed tool set.
On this server use:

| They say | Use |
|---|---|
| Any tool you don't have | Knowledge base topic `09-mcp-tooling-gaps` maps each to this server's |
| `GetArtifact`, `Get<Kind>Snapshot`, `GetProcessGraph` | `ReadArtifact` (by name; a part with `path`) |
| `Create<Kind>` (`CreateFlow`, `CreateBlock`, `CreateValueSet`, `CreateRelationalDataModel`...) | `CreateArtifactOfKind` with that kind and the metadata the topic shows |
| `UpdateArtifact` (a merge patch), `AddFlowStep` and other per-part tools | `PatchArtifact` or `ReplaceArtifact` |
| The reference builders | `BuildArtifactReference` writes a reference to an artifact for you (`ofModule` for an artifact of a module this one depends on), and `ValidateReference` checks one - one into a module of the solution against that module's draft: prefer them to a reference written by hand |
| The expression builders | Write the expression as the JSON `02-expressions` shows; missing ids are filled in |
| The journey drafting tools | `CreateArtifactOfKind` with the body `11-journeys` describes |
| A page's or a component's tree written whole | Never: the page tools, a node at a time (above) |

Don't ask for a tool this server doesn't list, and don't guess that one exists.

## Another module's artifacts

- **Read them where they are**: `ListArtifacts` and `ReadArtifact` with that module in `module`. A name that says
  another module (`common:Customer` in a call on `sales`) is refused, with the call to make.
- **Name them with their module's name**, once this module depends on it (`AddModuleDependency`; a module of the
  same solution takes no version): `common:Approve`, `ValueSet:common:Status`,
  `Relational:common:Parties:common:Customer`. Knowledge base topic `15-solutions` has each kind's form, and what
  never crosses a module: a lookup (entities that look each other up live in one data model of one module), an
  entity added to another module's data model, a search query's scope.
- **See who uses them**: `GetArtifactDependants` lists what uses an artifact in its own module and in the
  solution's other modules, each with its `module`. A change to what another module uses is checked there too
  (`ValidateSolution`); a delete of it is refused while it is used.

## The order

Knowledge base topic `14-build-order` is the rule. In short: module dependencies; security (permissions, then
roles, then groups and services); whenever users are needed, the access zones they come through, early - capability
tags, then capability sets, then the zones -, so the users can be made while the rest is built; value sets; data
types and input types; data models, then their entities; queries, full-text models, file models; what is imported
(external REST and GraphQL APIs, MCP servers and agents); knowledge sources and document extractors; configurations,
resources, notifications; event definitions; blocks; flows, each with its steps right away; processes; logic agents
(after the flows, blocks and processes they call, before the flows and processes that run them), each agent's
principal after it; what runs or exposes them (jobs, event handlers, API nodes, MCP tools, recipes); then what a
zone waited for (a capability set's rule that names a capability, a zone's event flows); then, in the solution's
experience module (the `authoring` skill, section 5), its dependency on the logic modules, personas, views, style
sheets and components, pages, journeys, then experiences; then, in the solution's analytics module, its dependency on
the modules it measures, capabilities (a parent before its parts), outcomes, then dashboards; last, once their texts are settled, each module's
translations (below). Within a layer, what another artifact of that layer
references comes first. Two artifacts that need each other: create one without the reference, the other with it,
then add the missing reference.

**Across a solution's modules**, build the module that is used first - common modules, then the feature modules
that name their artifacts, then the experience module, then the analytics module - and in each the order above
(`15-solutions`). A metric is made before the flow step that records it, and both before the outcome that reads it.

## Translations

A module's texts - every display name, label, message and page text - are written in its own language; each other
language is a localization module of the module's draft (`<module>.localization.<language>`), kept beside the module,
not an artifact of it (`01-app-structure`). Translate once the texts are settled, at the end of the build:

1. `GetTranslationLanguages`: the module's language, how many texts it has, each language with its status and
   progress. `AddTranslationLanguage(language)` adds a language the spec names.
2. `GetTranslationTexts(language, state: "Untranslated")`: each text's `key`, its source, its `{{tags}}`, where it is;
   at most 200 a call (`skip` for the next).
3. `SaveTranslations(language, translationsJson)` with `[{ "key": "...", "text": "..." }]`, at most 200 a call. A
   translation keeps every `{{tag}}` of its source; a person's translation is kept. The answer says each key it
   didn't save and why. A text added a moment ago is listed once the draft's texts are built again, within seconds.
4. `UpdateTranslationStatus(language, "Ready")` once no text of it is untranslated or stale: a Ready language is
   published with the module. What a model wrote shows in the Locale app as a model's, for the translators to confirm.

## After each task

1. `ValidateArtifact(artifactId)` for what the task made or changed - a page: `GetPageProblems`, and no warning left
   in the page tools' answers -: nothing reported.
2. The task's tests (testing skill).
3. `UpdateChangeTask` with `done` and what was built, so the change shows it. The Server records the artifacts
   the task created and changed on the change itself.

And once at the end of the build: `ValidateModule`, for each module the change edited. It builds the module as
Studio opens it and reports everything Studio would warn about; the module isn't done while it reports an error.
When the module is in a solution with others, `ValidateSolution` after it: every module of the solution, each
checked the same way, with the others as they stand - what one module broke in another shows there.
