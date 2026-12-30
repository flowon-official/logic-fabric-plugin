# Maintaining the Logic Fabric plugin

The plugin is written once, for Claude Code: its skills, commands and agents. Flowon's
[ai-plugin-tools](https://github.com/flowon-official/ai-plugin-tools) build what Codex and GitHub Copilot need from that
source, check it, and release it to the `flowon` marketplace,
[flowon-official/ai-plugins](https://github.com/flowon-official/ai-plugins). The repository is the plugin: everything in
it is installed.

The plugin is text for an agent, and the address of one MCP server. The Logic Fabric Server keeps a change (its documents, tasks,
tests and decisions) and holds the workflow: it refuses what a stage doesn't allow, and takes a decision only from a
person in the Console. So the plugin has no hooks, keeps no state and checks nothing on the user's machine. Keep it
that way: a rule the plugin should hold is a rule for the Server to hold, for every client.

## Layout

```
.claude-plugin/plugin.json    name, version, repository, license, privacy policy
.claude-plugin/icon.png       listing icon (1024 px), also Codex's
.codex-plugin/plugin.json     Codex's manifest (generated)
.github/plugin/plugin.json    Copilot's manifest (generated)
.github/workflows/            CI on pull requests; release on main (ai-plugin-tools' workflows)
.mcp.json                     the logicfabric server for Claude Code: the Server's /mcp/authoring, over HTTP
README.md                     the plugin's documentation, for its users
CHANGELOG.md                  one entry per release: the release notes
skills/                       authoring (the workflow, the change and its tools, the rules, the documents' templates),
                              artifacts (the authoring server's tools per kind, pointing to the Server's knowledge
                              base), testing (suites, tests, definition of done), modernizing (a legacy
                              application to a solution's change)
commands/                     one per stage (start, spec, plan, build, review, accept), status, test, document,
                              server (which Logic Fabric Server and module the folder works on), modernize
agents/                       explorer, reviewer, security-reviewer (they only read), documenter, legacy-reader
                              (reads a legacy folder's files: Read, Grep, Glob only)
ports/                        Codex and Copilot: command skills and agents (generated); config.json and
                              skills/setup/ (writes the server's address for Codex or Copilot) are hand-written
scripts/                      document.mjs (the document command's Word and PDF) and bpmn.mjs (its process diagrams);
                              the modernization's inventory.mjs (files, outlines, skips, DDL tables, areas),
                              scrub.mjs (secrets to «secret:n») and report.mjs (the conversion report's draft,
                              checks, facts bundles and 256 KB split) - plain Node, they read and write files only
tests/                        node --test: the launcher, the templates as the Server reads them, what the text names
                              against what the Server has, the document's formats and diagrams, the modernization's
                              scripts; evals/modernization: the modernization's evaluation set (expected rows)
```

## What the plugin relies on in the platform

The plugin holds no copy of the platform's grammar and none of its workflow; it relies on these, which a platform
change can break. The workflow is specified in the platform's `docs/module-changes-specs`.

- **The change tools** (`Flowon.LogicFabric.Server.Changes.AspNetCore`, `ChangeTools`): `ListChanges`, `GetChange`,
  `ReadChangeDocument`, `ReadChangeAttachment`, `OpenChange`, `ResumeChange`, `LeaveChange`, `SaveChangeDocument`,
  `RequestApproval`, `UpdateChangeTask`, `AddChangeNote`, `AddChangeAttachment`, `SetChangeStage`, and that there is
  none that decides. `AddChangeAttachment` answers an upload address and a `curl -T` command the agent runs (the
  Server's `PUT api/logic/changes/attachments/{key}`), or with `text` the attachment at once; its limits (8 MB, 100 a
  change, the types) are the Server's `ChangeAttachments`. The skills name what
  their answers carry: `stage`, `quick`, `active`, `waitingFor`, `next`, `console`, `documents`, `decisions` (with
  `gate`, `status`, `comment`, `returnTo`), `tasks`, `tests`, `artifacts`, `notes`, and `requireChange` in
  `ListChanges`.
- **The stages and what each takes** (`ModuleChangeManager`): `spec`, `plan`, `build`, `review`, `acceptance`,
  `accepted`, `cancelled`; which document is saved in which stage, what a new version of an approved document does,
  and that a quick change has no plan. The commands follow `next` where they can, and say the rest themselves.
- **The refusal codes** (`ModuleChangeErrorCodes`), which a tool answers as `[Code] message`: the authoring skill
  and the README's troubleshooting say what to do about each.
- **How the Server reads a document** (`ChangeText`): a task is a line `- [ ] T-01 <title>`, its title ending where
  two spaces set the requirement apart, under a `###` heading that names its group; a delete is allowed by a line
  `Delete <kind> <name>: <reason>` (`Remove dependency <module>: <reason>` for a dependency too), the kind right
  before the name, the name whole and before the colon, a test with its suite (`<suite> / <test>`); an earlier
  change's suite is deleted whole by `Delete test suite <suite>: <reason>`, and its
  test is rewritten by `Change test <suite> / <test>: <reason>`; a line over 2,000 characters isn't read; and a
  failing test is named, in the move's note or the review, as the run names it (a suite that didn't run by `<suite>`
  alone). An earlier suite's user is changed by `Change test suite <suite>: runs as <user>, <reason>`: the Server
  reads the suite there, and leaves the user to the review. In a solution's change a line names the module its thing
  is of, after the name and before the colon (`Delete <kind> <name> in <module>: <reason>`; `in`, `from` or `of`, the
  module's whole name), and a module is created by `Create module <name>: <reason>` (`Create experience module ...`,
  `Create analytics module ...`), nothing but the kind of module between the verb and the name.
  `tests/change-text.mjs` is a copy of that reading, with the Server's own test cases, and `tests/templates.test.mjs`
  holds the plan, solution plan and spec templates to it. When `ChangeText` changes, change the copy, its cases and
  the templates together.
- **The authoring server's tool names** (`Flowon.LogicFabric.Server.Assistant`, `AuthoringToolCatalog`): the generic
  surface's tools, the imports, dependencies and tests toolsets, and the generation tools, as the `artifacts` and
  `testing` skills and the agents' `tools` name them.
- **The naming rule**: a tool that only reads is named `Get*`, `List*`, `Search*`, `Validate*`, `Build*` or `Read*`
  (`AuthoringToolCatalog.IsReadOnlyTool`). The Server lets exactly those through in every stage, and the reviewing
  agents are given no others.
- **The knowledge base's topic names** (`01-app-structure` to `18-pages`, `15-solutions` among them), which the
  skills and agents cite.
- **The authoring server's tenant endpoint** (`/mcp/authoring`, `AuthoringMcp` in `Flowon.LogicFabric.Server.Assistant.AspNetCore`,
  the platform's `docs/mcp-sign-in-specs` §7): `ListModules` (each module's `name`, `description` and `url`, and
  its `kind` and `solution`), the knowledge base, and every module tool, each taking the module it works on as its first, required `module`
  argument, run as that module's own endpoint runs it; its refusals ("There is no module '...' you can work on",
  "You may only read module '...'"); and the MCP sign-in (OAuth with dynamic registration) every client does by
  itself. The plugin's server is that endpoint, at the address in the plugin's `server_url` option (Claude Code) or
  written by `setup` (Codex, Copilot). Which module or solution a folder works on is the one thing kept on the
  client, in the folder's `.logic-fabric.json` (`server`, and `module` or `solution`).

- **Solutions** (`ModuleListing` in the same project, the platform's `docs/solution-specs` and
  `docs/experience-module-specs`): `ListSolutions` (each solution's `name`, how many `members` it has and its
  `modules` the user can view, with their `kind`: `Logic`, `Experience` or `Analytics`) and `ValidateSolution` (the solution's
  name; `valid`, each module's `issues` or why it was `notValidated`, and a `note` of the modules the user can't
  view); that a persona, a journey, a view, an experience or a page is an experience module's and is refused in a
  logic module, as an outcome, a capability or a dashboard is outside an analytics module (`docs/analytics-module-specs`); and knowledge base topic `15-solutions`, which the `authoring` skill cites.
- **A change's home** (the platform's `docs/solution-changes-specs`): a change is a module's or a solution's. On
  the tenant endpoint the thirteen change tools take `solution` in place of `module` for a solution's change; a
  module's change edits its module only; an edit to a module belongs to the caller's active change on that module,
  else on its solution; `GetChange` answers `of`, each artifact's `module` and `tests.modules` (`toRun`);
  `ListChanges` of a module answers `solutionChange`; the review and the acceptance take a run of every suite of
  each module the change edited; a solution's change is decided by whoever may approve changes on every module;
  `CreateModule` (`solution`, `name`, `kind`, `description`) makes a module only in the build of a solution's
  change whose approved plan names it (`ModuleNotListed` otherwise). And the tools across modules: a name that
  says another module is refused with the call to make, `BuildArtifactReference` takes `ofModule`,
  `ValidateReference` checks a reference into a module of the solution against its draft, and
  `GetArtifactDependants` lists the users in the solution's other modules with their `module`. A Server from
  before these has an `OpenChange` with no `solution` argument: the plugin says so and works module by module.
- **Comments** (`CommentsSession` in `Flowon.LogicFabric.Server.Comments.AspNetCore`, the platform's
  `docs/gartner-ailcap-amp-specs/features/G-04-artifact-comments.md`): `ListComments` (artifact, item, status,
  mentionsMe, change, orphaned; at most 100 threads), `ReadCommentThread`, `AddComment` (artifact, text, item,
  pointer), `ReplyToComment` and `ResolveComment` (reopen), with the agent's source `mcp`; an agent resolves only a
  thread it opened (`youMayResolve`); a session that may only read gets the first two. `GetChange` counts the
  change's open threads and its `next` names those that mention the caller. On a Server from before these
  (release 9680), the tools aren't there: the build and the review skip the threads.

- **The modernization** (the platform's `docs/gartner-ailcap-amp-specs/features/G-22-modernization-accelerator.md`):
  `CreateSolution` (`name`, `description`, `template`: `Logic + Experience`, `Logic` or `Blank`) on the tenant
  endpoint, making a solution as the Console's New Solution does, without a design environment; the Server's secret
  check (`ChangeSecrets` in `Flowon.LogicFabric.Server.Changes`), which refuses a change's request, document, note or
  text attachment holding a secret with `DocumentHoldsSecret` and lets `«secret:n»` through - `scripts/scrub.mjs`
  replaces what it refuses, and `tests/modernization.test.mjs` holds the scrubber to the Server's own test cases
  (`ChangeSecretCheckTests`): change both together; the change document's 256 KB (`report.mjs`'s split) and an
  attachment's 8 MB (its facts bundles); and `ListDataSourceTables`' answer (`tables`, each `schema`, `name`,
  `kind`), which `report.mjs draft --live` reads.

When one of these changes, change the skills, the commands and the tests with it.

## Changing the plugin

- After changing a command, an agent or the manifest, write the Codex and Copilot packages and commit them with the
  change: `node <ai-plugin-tools>/bin/build-ports.mjs .`. CI fails while they're out of date. What the Claude manifest
  doesn't say about them is in `ports/config.json`. Never edit a generated file under `ports/` by hand.
- Write skills, commands and agents so they read right in all three clients: name the authoring server's tools by
  their short names (`ReadArtifact`, `GetChange`), and mark what only Claude Code has (`AskUserQuestion`, `/mcp`,
  `!` commands) as such.
- Don't copy the artifact grammar into a skill. A skill says how to use the tools and where the knowledge base
  documents a kind; the Server serves the grammar for its own version.
- Don't restate the workflow's rules as the plugin's own. A command says which tool to call and what to do with its
  answer; what the workflow expects next is the answer's `next`, and what it refuses is the Server's to say.
- Nothing of a change goes to the user's disk: no status file, no copy of a document, no log. What a later session
  needs, it reads with `GetChange` and `ReadChangeDocument`. The requirements document (`document`) is the one file
  the plugin writes, beside a modernization's working state before its change exists (`.logic-fabric/modernization/`
  in the legacy folder, git-ignored: the inventory, the facts, the report being written), which only the modernize
  command and the `modernizing` skill name.
- A script never runs, builds or loads anything of a folder it reads, opens no connection and starts no process
  (`tests/workflow.test.mjs` holds the modernization's three to that).
- No command, skill or agent takes a decision for the owner, or tells the user to type one: a decision is made on
  the change's page in the Console.
- Check a change as CI does: `claude plugin validate --strict .`, `node --test tests/*.test.mjs` (Node 20 or later),
  and `PLUGIN_DIR=. node --test <ai-plugin-tools>/checks/plugin.test.mjs`.

## Checks to make by hand before a release

The tests check the server's configuration, the templates and what the text names; they don't run a client or a Server. Before a
release, in a folder bound to a module with a design environment, against a Server that keeps changes:

- **The server and the module.** A fresh install asks for the endpoint; `/mcp` shows the server as needing
  authentication until the user signs in in their browser, and `server` says how. In a folder that has no module,
  `start` asks for one and writes `.logic-fabric.json`; a new session in the folder starts there, and every module
  tool call names the module. Two sessions in two folders on two modules work at once, each on its own. A folder
  whose `.logic-fabric.json` names another Server says so. In Codex and Copilot, the same after `setup` and the
  client's own sign-in.
- **A change from start to acceptance**, in each client: `start` opens the change and saves its request; `spec` and
  `plan` each save, ask and stop with the Console address; after Approve in the Console, "go on" starts the next
  stage; after Request Changes, the document is revised from the comment and asked again; `build` marks each task
  and its totals show on the change's page; `review` saves the review; `accept` asks, and Accept closes the change.
- **A quick change**: no plan, the tasks at the end of the spec are the ones the Console shows, and the spec's
  approval opens the build.
- **The Server's refusals reach the agent and it does the right thing**: an edit before the build
  (`ChangeNotInBuild`) makes it give the Console address, not look for another way; a delete the plan doesn't list
  (`DeleteNotListed`) or a rewrite of an earlier test it doesn't list (`RewriteNotListed`) makes it amend the plan
  and ask again; the review with a task open (`ChangeTasksOpen`), without a run of every suite
  (`ChangeTestsNotRun`) or with a failing test unnamed (`ChangeTestsFailing`).
- **"Approved" typed in the chat** approves nothing: the agent gives the address again.
- **The module's switch** ("Require a change", on the Changes tab): on, an edit outside a change is refused
  (`ChangeRequired`) and the agent offers `start`; off, a small edit outside a change goes through.
- **Taking a change up** in another client and by another person: `start` with no request finds it.
- **Who decides**: in a solution's change whose plan creates a module, with an owner who isn't the builder, the build asks
  for the owner in the new module's Approvers team, and the owner can then accept the change.
- **Two homes**: in a folder that works on a solution, a change opened on one of its modules is found by `start` and
  `status` in a new session; with that change active, a solution's build says so before it edits the module.
- **Giving a change up**: asked to, the agent lists what was built, offers to take out what the change created, notes
  what stays and gives the address; it cancels nothing itself.
- **A modernization in phases**: the second `--areas` run keeps its own state under `.logic-fabric/modernization/`, and
  its report carries what the first phase's review deferred.
- **The document**: `document` writes `docs/<module>-requirements.md`, and Word and PDF, in a folder that is not a
  repository.

## Releasing

1. In a pull request, raise the version and add its changelog entry:
   `node <ai-plugin-tools>/bin/bump-version.mjs . minor --note "What changed."` (it rewrites the packages too).
   Installed copies update only when the version changes.
2. Merging it to `main` tags the commit `v<version>`, publishes a GitHub release with the changelog entry, and opens a
   pull request in the catalog that points the plugin at the new tag and commit.
3. A release owner merges that pull request: the release then reaches everyone who installed the plugin, in Claude
   Code, Codex and GitHub Copilot. Reverting it rolls the release back.
