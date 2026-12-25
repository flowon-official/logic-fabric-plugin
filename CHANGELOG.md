# Changelog

Each release is tagged `v<version>`.

## Unreleased

- How a solution is judged is planned, built, reviewed and documented in its analytics module: outcomes, capabilities and
  dashboards over the business metrics its flows record (knowledge base `20-analytics`). A plan creates the module by
  `Create analytics module <name>: <reason>`. Release this only once a released Server has analytics modules.

## 0.7.1 (2026-12-17)

- The modernization's text, from its first run through screens into pages: a legacy-reader returns `screen` facts (now in
  its table of kinds), the report's `Secrets scrubbed` line is filled with the scrubber's count in step 6, an open
  `Modernize <application>` change is taken up rather than a second one opened (a newer report goes in as a request
  version only before the spec is saved, after that as a note), and the authoring skill points to the page tools under
  the `artifacts` skill's "Changing".
- A modernization builds the site its pages open in: the legacy application's shell (its main menu, start screen and
  sign-in) maps to the experience module's `Experience` drawn by its pages (`shell: "pages"`, its menu in the legacy
  menu's order, home page, sign-in page, phone tab bar) as one report row, and `report.mjs check` names a report that
  proposes pages without it. The legacy-reader records the shell as `navigation` facts; the plan ends the experience
  module's work with the experience (in any change that makes pages, not only a modernization), and the reviewer
  reports pages with no experience that opens them as a major finding.
- `accept` goes on when the only open finding is one the review leaves to the owner (a requirement to add, defer or
  accept as a risk): the acceptance names it first as the owner's decision, which the owner takes in the Console.

## 0.7.0 (2026-12-16)

- `/logic-fabric:modernize <folder>`: a legacy application's folder on your machine - its schema (a live database
  through the design environment, or DDL scripts), its database code (T-SQL, PL/SQL, PL/pgSQL, MySQL), C#, VB.NET and
  Java, and screenshots of its screens - read into a conversion report whose rows each name a legacy element, the
  artifact proposed for it, its module, a confidence and the lines it comes from, then a change of the target
  solution with the report as its request (the `modernizing` skill). Nothing of the application is run; an inventory
  script outlines its files, `legacy-reader` agents (Read, Grep and Glob only) read it area by area into cited
  facts, and a scrubber replaces every secret with `«secret:n»` before anything reaches the Server. Its working
  state is kept in the folder's `.logic-fabric/modernization/` (git-ignored), so a long modernization resumes.
- A solution is created over MCP when the user asks (`CreateSolution`, the `Logic + Experience` template by default),
  as the Console's New Solution creates it.
- A change's text that holds a secret is refused (`DocumentHoldsSecret`): the authoring skill and the README say
  what to do.
- A modernization change's spec names the report's rows each requirement comes from, its plan a task per row and a
  test per converted rule citing its legacy lines, and its review a `## Coverage` table: each row built, deferred or
  refused, which the reviewer checks.
- Needs a Server with `CreateSolution` to create the solution from the plugin; without one, the
  solution is created in the Console.

## 0.6.0 (2026-12-15)

- An experience module's pages, components and style sheets. They are built a part at a time with the Server's page
  tools - the catalogue of the page grammar, a page's outline, its data sources, elements, blocks and sections, a
  node's texts, properties, styles, classes, bindings, other keys and actions, and what a page, a component or a
  style sheet holds beside its tree (`UpdatePageSetting`) - never written whole: a node a person locked in Studio
  stays theirs. A change's answer says the warnings it left (a control a screen reader can't name, a data source a
  persona can't read), fixed in the same task. Needs a Server whose page tools include `UpdatePageNodeKey` and
  `UpdatePageSetting`.
- A module's translations: the languages of its draft, the texts left to translate, translations saved as a model's
  (a person's kept) and a language marked Ready to publish with the module (`GetTranslationLanguages`,
  `GetTranslationTexts`, `AddTranslationLanguage`, `SaveTranslations`, `UpdateTranslationStatus`).
- The spec describes the experience: its personas, its pages (route, who they are for, what they show and do), its
  navigation, its look and its languages. The plans build an experience module's style sheets, components, pages and
  experience, then its translations, each with when it is done.
- The review checks the experience: every page the spec lists, what is public, who can reach what, the actions'
  targets, forms and lists, accessibility, tokens over written styles, the experience's navigation, locked nodes,
  and each language complete and Ready. The explorer, the reviewer, the security reviewer and the documenter read
  pages' outlines and the module's languages.
- A `File` Resource (a logo, an image, a font) is made by uploading its file first (`UploadResourceFile`), then
  creating the Resource with the metadata the upload answers.
- A design environment's test users are its workbench users - a name and the module's groups and roles - which never
  sign in: a plan no longer asks for a sign-in provider for them.

## 0.5.0 (2026-12-14)

- Comments on artifacts. The build reads the open comment threads on what the change made before it hands the
  change to review, answers those that ask it, and resolves only threads it opened; a request a thread makes that
  the plan doesn't have is a plan amendment or the owner's call. The review opens one thread per blocker or major
  finding on its artifact (or the item its path names), and on a fixed finding replies with the fix and resolves
  it. The reviewers read the open threads on what they review. Needs a Server with the comment tools (release
  9680 or later); on an earlier one the threads are skipped.

## 0.4.1 (2026-12-12)

- The plugin's icon is named in its Claude manifest (`icon`), for the directory listing.

## 0.4.0 (2026-12-12)

- A change of a solution. A piece of work that spans a solution's modules - several of them, something they share,
  or a new module - is one change, opened on the solution: one request, spec and plan over its modules, built in
  each, and decided by someone who may approve changes on every module. `start` reads the solution first (its
  modules, what each depends on, what the common modules hold) and says whether the request is a module's change
  or the solution's. A module's change edits its module only. Needs a Server that keeps a solution's changes (its
  `OpenChange` takes `solution`); on an earlier one the plugin says so and works module by module.
- A folder works on a module or on a solution: `.logic-fabric.json` takes `solution`, and `server` offers both.
- How a solution is laid out. The authoring skill says where a thing goes: reuse what exists anywhere in the
  solution; what one module uses goes there, what several use in the module they all depend on (a common module);
  entities that look each other up live in one data model of one module; a dependency points down; a moved thing
  is promoted, not copied. The spec has a "Where it goes" section, and the review reports a wrong placement.
- A solution's plan (the `plan-solution` template): the modules in the order they are used, every task with its
  module under `### <module>: <layer>`, a new module by its own line (`Create module <name>: <reason>`, then
  `CreateModule`), and every delete, rewritten test and removed dependency with its module
  (`Delete <kind> <name> in <module>: <reason>`). The change's suite exists in each module it edits, and the
  review and the acceptance take a run of every suite in each of them, with the solution validated as one.
- Another module's artifacts: read and changed in a call on that module (a name that says another module is
  refused), named with that module's name once the dependency is there, and listed with their users across the
  solution (`GetArtifactDependants`).
- The kinds and the build order are complete: capability tags, what is imported, knowledge sources and document
  extractors, logic agents and their order with the flows around them, capability sets and access zones, and the
  experience module's pages, components and style sheets. Knowledge base topics `15-solutions` and
  `09-mcp-tooling-gaps` (the tools' two surfaces) are cited.
- The security reviewer reads a solution's modules as one (`ListSolutions`, `ValidateSolution`) and the files a
  spec cites; the explorer maps a solution; the documenter covers access zones, knowledge sources, extractors and
  pages, and says what a module takes from another.

## 0.3.1 (2026-12-12)

- Whenever a change needs users, its spec names the access zones they come through and its plan creates them, early, before the personas' test users are made in them: a user exists only in an access zone. The review reports a change that needs users and has no zone.

## 0.3.0 (2026-12-11)

- Solutions: a module is in a solution, whose modules are built, run and released together. A change opened on
  the folder's module builds in the other modules of its solution too, and the agent checks them as one before the
  review (`ValidateSolution`); the reviewer does the same, reading each artifact in the module the change names it
  with. `ListModules` says each module's kind and solution, and `ListSolutions` lists a solution's modules.
- Personas, journeys, views, experiences and pages are built in the solution's experience module, never in a logic
  module, where the Server refuses them. The plan names that module in those tasks; if the solution has no
  experience module, you add one on the solution's page in the Console.
- It needs a Logic Fabric Server from release 2026-12-10 on, which keeps solutions. On an earlier one a module is
  worked on alone, as before.
- A change keeps the documents it was made from: `start` attaches each file the request came with, and `spec`,
  `build` and `review` each document the user gives along the way, with a line about what it is
  (`AddChangeAttachment`, then the `curl` command it answers: the file goes from your shell to the Server, never
  through the model). The owner downloads them from the change's page in the Console; the spec cites them by name,
  and the reviewer reads them (`ReadChangeAttachment`). A Server without attachments keeps none, and the change goes
  on without them.

## 0.2.2 (2026-12-08)

- Every display name the agent writes is in Title Case: an artifact's, a property's, an input's or output's, a value
  set value's, a role's or group's (`Order Number`, `Permit Applicant`, `Date of Birth`, `VAT Number`), never the name
  itself or sentence case. The Console, Studio and the Operations app show display names to a module's users. The
  `authoring` and `artifacts` skills say so, and the reviewer reports a display name that isn't.

## 0.2.1 (2026-12-06)

- `status` asks the Server for a change's summary (`GetChange` with `summary`): its tasks counted by state with only
  the open and blocked ones listed, and what it built counted by kind. A change of a hundred tasks answered more than
  a client takes from one tool. A Server that doesn't take `summary` yet answers the whole lists, and the agent
  counts them.
- The sign-in is checked, not taken on the user's word: after "done", the `logicfabric` server's own `ListModules`
  has to answer. The agent never goes on with another MCP server that reaches the same Logic Fabric Server, such as
  a "Logic Fabric" connector added in claude.ai: it signs in apart, and the plugin's agents can't use it. `server`
  says how to sign in from the Claude desktop app.
- `server` says when the folder is one the client made for that session alone (the Claude desktop app with no
  folder chosen): its `.logic-fabric.json` goes with the session.

## 0.2.0 (2026-12-06)

- The plugin no longer needs the `lf` command-line tool, or .NET: its `logicfabric` server is your Logic Fabric
  Server's own authoring endpoint (`https://<your Server>/mcp/authoring`), reached over HTTP. You sign in to it in
  your browser, once per client (in Claude Code, `/mcp`, then Authenticate), and the client keeps the sign-in.
- Claude Code asks for the endpoint when the plugin is installed (its `server_url` option, changed later in
  `/plugin`). In Codex and Copilot, `setup` takes the Server's address and writes the endpoint into the repository.
- Every module is on one server: each module tool names the module it works on in its `module` argument, so nothing
  reconnects when the folder's module changes, and several sessions work on several modules at once. It needs a
  Logic Fabric Server from release 2026-12-06 on, whose tenant endpoint offers the module tools.
- A folder remembers its module in `.logic-fabric.json` at its root (`server`, `module`), written by `server` (or by
  `start`, the first time). Commit it to give everyone in a repository the same module. It replaces `lf`'s
  remembered folders and the `LF_SERVER` and `LF_MODULE` pins.
- `server` picks the folder's module; the Server is the plugin's setting. The `lf` tools `ListServers`,
  `SelectServer` and `SelectModule` are gone, and so is the plugin's launcher script.

## 0.1.0 (2026-12-04)

- The first version of the Logic Fabric plugin, for Claude Code, OpenAI Codex and GitHub Copilot: a change to a logic
  module goes from a request to a spec, a build plan, a build with tests, a review and an acceptance.
- The Logic Fabric Server keeps the change: its request, spec, plan, tasks, test runs, review, acceptance summary
  and every decision are stored with the module and shown on the change's page in the Console. Nothing of a change
  is kept on the user's machine or in a repository, so a change can be taken up in another client, or by a
  colleague.
- Approvals are the owner's, made in the Console: the agent asks for a decision on the spec, the plan and the
  finished change, gives the address of the change's page and stops. After an approval it goes on from where the
  Server says the change stands; after a comment it revises the document and asks again.
- The Server holds the workflow, for every client: the module changes only in a change's build, against the
  approved spec and plan; a delete, a removed or rewritten test or a removed dependency must be named in the
  approved plan, by its kind and whole name, unless the change created it; a change goes to its review and to its
  acceptance only with every test suite run since its last edit, each failing test fixed or named; and nothing of
  a change is altered while it waits for acceptance.
  The plugin has no hooks. A module's owner makes the workflow mandatory for agents with the module's switch in
  the Console, "Require a change".
- It builds through the Logic Fabric Server's authoring MCP server, reached with the `lf` command-line tool, signed
  in as the user (the `logicfabric` server). In Claude Code the plugin starts it; the `setup` skill configures it
  for Codex and Copilot.
- Several Logic Fabric Servers: `lf` keeps a sign-in per Server, and `server` picks the Server and the module a
  folder works on. The `logicfabric` server is pointed there while it runs - its tools change at once, with no
  reconnect - and the folder remembers the choice. A folder can be pinned to a Server or a module for everyone
  (`LF_SERVER`, `LF_MODULE` in its Claude Code settings).
- In a client that renders MCP Apps, the Server's answers come with views: a module's changes and each change, a
  change's document, a test run and a validation, with refresh, run again, open in the Console and "hand this to
  the agent". A view never decides. Terminals answer in text as before.
- Commands: `start`, `spec`, `plan`, `build`, `review`, `accept`, `status`, `test`, `document`, `server`. Agents: `explorer`,
  `reviewer`, `security-reviewer`, `documenter`. Skills: `authoring`, `artifacts`, `testing`. The artifact grammar
  isn't copied: the skills point to the Server's knowledge base.
- A change's tests are one suite, each test named by the acceptance criteria it proves, and they stay in the module
  as its regression tests.
- A quick change, of at most two artifacts and no data model change, has no plan: its tasks end the spec, and the
  spec's approval opens the build.
- `document` writes the module's business requirements document as built (Markdown, Word or PDF, with a BPMN
  diagram of each business process) to `docs/` or where the user says.
- From the first change worked against a Server from its request to its acceptance: `start` says, before a change is
  opened, that a module with no design environment can't run its tests (so its changes stop at the end of their
  build) and that a person creates one in the Console; and `setup` gives Codex ten minutes for a tool call, since a
  run of the tests that first starts the design environment outlasts its 60 seconds.
- From the first module built whole through the plugin (every artifact kind, eight suites): the skills say how an
  artifact is read when two kinds share its name (`<kind>:<name>`), that capability tags and the organization block
  are patched with the artifact, how a test removes its data (`cleanup`, `cleanUpCreated`, `beforeEach`, a cleanup
  step marked Continue on error), how a persona's suite is run as that persona's user (`runAs`, by name or email),
  and how a run's coverage (`untouched`) is read. `DocumentExtractor` is in the kinds table.
