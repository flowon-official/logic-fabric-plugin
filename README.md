# Logic Fabric

Build Logic Fabric modules the way software is built. You describe what the business needs; Claude writes a spec in
Logic Fabric terms for you to approve, then a build plan with its tests for you to approve, then builds the data
models, logic blocks, flows, business processes, APIs, security, integrations, agents and journeys, tests them, has
them reviewed, and shows you the results to accept. It can also document a module as built.

Claude works through your **Logic Fabric Server's authoring server**, signed in as you. It changes the **draft** of
a module - or of the modules of a solution, when the work spans them -, exactly as Studio's edits do, and it can only
see and change what your permissions on each module allow. Tests run in the design environment. Publishing a version
and releasing it to an environment stay in the Console.

The work itself is kept by the Server too. Each piece of work is a **change**, of one module or of a whole solution:
its request, spec, plan, tasks, tests, review and your decisions are stored with it and shown in the Console. Nothing
of it is kept on your machine or in a repository, and you approve in the Console, not in the chat.

## Before you start

You need:

- **The address of your Logic Fabric Server** (your tenant's host, where you open the Console), and a user who may
  edit the module.
- **Someone who may approve**, you or a colleague: a member of the module's Approvers or Administrators team, or a Tenant
  Administrator. Being able to edit the module isn't enough (see [Approvals](#approvals)).
- **A solution** with its design environment, or a module of one. You create a solution in the Console, or let Claude
  create it when `start` or `modernize` offers to; its design environment is always created in the Console. The plugin
  builds in the modules a solution has, and creates a new module of it when a change's approved plan says so.
- **Claude Code**, and **Node.js 18 or later** for the Word and PDF documents. Nothing else: the plugin connects to
  your Server's authoring endpoint over HTTP, and you sign in to it in your browser.
- **A folder to work in.** A folder works on one module, or on one solution, and remembers which in `.logic-fabric.json`. It
  doesn't have to be a repository: nothing of a change is kept in it. In the Claude desktop app, choose the folder:
  a session without one works in a folder made for it alone, and the module chosen there goes with the session.

## Install

1. Add the marketplace and install the plugin:

   ```bash
   claude plugin marketplace add flowon-official/ai-plugins
   claude plugin install logic-fabric@flowon
   ```

   Claude Code asks for the plugin's one setting, **Logic Fabric authoring endpoint**: your Server's address followed
   by `/mcp/authoring`, e.g. `https://contoso.logicfabric.example/mcp/authoring`. To change it later: `/plugin`,
   Logic Fabric, its options.
2. Restart Claude Code in your folder, open `/mcp`, select **plugin:logic-fabric:logicfabric** and choose
   **Authenticate**. Your browser opens the Server's sign-in, then a page that asks you to allow the client, with
   read or write access; Claude Code keeps the sign-in and renews it. The server then offers your modules, the
   Server's knowledge base and every module tool. In the Claude desktop app, sign in where it offers it for the
   session's `logicfabric` server; if that doesn't take, sign in from a terminal (`claude`, then `/mcp`): the app
   and Claude Code keep one sign-in. A session started before the sign-in needs a new one.
3. Run `/logic-fabric:start <what the business needs>`. The first time, it asks which module the folder is for and
   writes it to `.logic-fabric.json`.

## Modules and Servers

The `logicfabric` server is your Logic Fabric Server's **tenant endpoint**: every module you may work on, each tool
call naming the module it works on. So nothing reconnects when you change module, and several sessions - in
several folders, or worktrees of one repository - work on several modules at the same time, each on its own.

**`/logic-fabric:server`** lists the modules you may work on and lets you pick the folder's; you can also name it:
`/logic-fabric:server Sales`. The folder remembers it in `.logic-fabric.json` at its root:

```json
{ "server": "https://contoso.logicfabric.example", "module": "Sales" }
```

It holds no secret. Commit it, and everyone who works in the repository works on the same module, each signed in as
themselves. `/logic-fabric:status` says which Server and module a folder works on. A folder that works on a whole
solution names it instead:

```json
{ "server": "https://contoso.logicfabric.example", "solution": "Retail" }
```

### Solutions: one module, or several

**A module is in a solution.** A solution's modules are built, run and released together, and are laid out in
layers: **common** modules that hold what the others share (roles and permissions, value sets, data types, the
entities several modules use, shared flows), **feature** modules on top of them, and an **experience** module in
front, which holds the personas, journeys, views, experiences and pages. An **analytics** module, on a Server that has
them, says how the solution is judged: its outcomes, capabilities and dashboards. Claude defines them and never sees a
figure; your operators see them in Operations.

A change has a home, chosen when it is opened:

| | A module's change | A solution's change |
|---|---|---|
| For | Work that stays inside one module | Work across modules: several of them, something they share, or a new module |
| Builds in | That module only | Any module of the solution you may edit |
| Its plan | The tasks of one module | The tasks grouped by module, the module that is used first |
| Tests before the review | A run of every suite of the module | A run of every suite of each module it edited |
| You approve it | As an approver of the module | As an approver of every module of the solution, new ones included |
| In the Console | The module's page, Changes | The solution's page, Changes |

`start` reads the solution first - its modules, what each depends on, what the common modules already hold - and
says which home the request needs and why. So a request that needs a new value set every module will use, an entity
in the sales module and the page that shows it is one change of the solution: the value set in the common module,
the entity in sales, the page in the experience module, built in that order and checked as one.

Claude places each new thing by a few rules, which the spec's "Where it goes" section shows you before anything is
built: what exists anywhere in the solution is reused where it is, never built twice; what one module uses goes in
that module; what several use goes in the module they all depend on; entities that look each other up live in one
data model of one module; and a new module is yours to approve, by its own line in the plan
(`Create module <name>: <reason>`).

A solution is created in the Console (Solutions), or by Claude when you say yes to its offer. A module outside a change of
its solution is created in the Console.

The plugin reaches one Logic Fabric Server at a time: the one its setting names. To work on another (staging, then
production), change the setting (`/plugin`, Logic Fabric, its options) and sign in to that Server in `/mcp`. A folder
set up for one Server says so when the plugin reaches another, rather than work on a module of the same name there.

If you installed the Claude Code plug-in that comes with the Logic Fabric platform's sources, or added a server of
your own for the same endpoint, remove it: you would see every tool twice. A "Logic Fabric" connector added in
claude.ai is another such server: it signs in apart, and signing in to it doesn't sign in the plugin. The plugin's
commands and agents work only with its own `logicfabric` server.

## Views in the conversation

In a client that shows a page beside a tool's answer (MCP Apps: Claude on the web and the desktop, Visual Studio
Code's Copilot chat), the Server's answers come with a view: the module's changes and each change (its stage, what
waits for you, its documents, your decisions, tasks, tests and what it built), a change's document as you read it, a
test run with its failing tests, and a validation's issues by artifact. A view can refresh, run the tests again, open
the change in the Console, and hand a failing test or an issue to the agent as a message in the conversation. It
never decides: approving, sending back and accepting stay on the change's page in the Console.

A terminal shows no views (Claude Code, Codex and the Copilot CLI answer in text); nothing of the workflow needs
them.

## Codex and GitHub Copilot

The plugin works the same way in OpenAI Codex and in GitHub Copilot (the Copilot CLI, and Visual Studio Code). It
needs Node.js 18 or later there too, for the Word and PDF documents.

1. Install it:

   ```bash
   copilot plugin marketplace add flowon-official/ai-plugins     # GitHub Copilot
   copilot plugin install logic-fabric@flowon

   codex plugin marketplace add flowon-official/ai-plugins       # Codex
   codex plugin add logic-fabric@flowon
   ```

2. In your repository, run the plugin's `setup` skill with your Server's address: `/logic-fabric:setup
   https://contoso.logicfabric.example` in Copilot, `$logic-fabric:setup https://contoso.logicfabric.example` in
   Codex. It writes the `logicfabric` server (the Server's `/mcp/authoring` endpoint) into the repository's
   `.github/mcp.json` for Copilot (`.vscode/mcp.json` for Visual Studio Code), or `.codex/config.toml` for Codex,
   where it also copies the plugin's agents into `.codex/agents/`. These files hold no secret and can be committed.
3. Trust the repository's folder when the client asks (neither loads a repository's servers otherwise), and sign in:
   Copilot opens your browser when it connects; in Codex, run `codex mcp login logicfabric` in the repository's
   folder. Then restart the client.
4. Choose the module with the `server` skill (`/logic-fabric:server`, `$logic-fabric:server`), or let `start` ask for
   it.

What differs from Claude Code:

- The commands are skills you run by name: `/logic-fabric:plan` in the Copilot CLI, `$logic-fabric:plan` in Codex.
  In Copilot you can pick the next step instead, as in Claude Code; Codex names it and takes it when you answer
  yes.
- The Server's address is written into the repository by `setup`, not kept as a setting of the plugin: run it again
  to point the repository at another Server.
- In Codex, run `setup` again after a plugin update, to refresh the agents.

Everything else is the same in the three clients, because the Server holds it: the stages, your approvals and what
a change may do.


## How a change is built

Every change goes through the same stages, the way a software change does. Claude does the work in each stage and
stops at the gates for you: nothing is built until you approve what will be built, and nothing is finished until
you accept it.

```mermaid
flowchart TD
    request["Request<br/>start"] --> spec["Spec<br/>spec"]
    spec -- "you approve" --> plan["Build plan<br/>plan"]
    spec -. "quick change:<br/>one approval" .-> build
    plan -- "you approve" --> build["Build<br/>build"]
    build -- "every task done,<br/>every test passes" --> review["Review<br/>review"]
    review -- "findings to fix" --> build
    review -- "nothing major open" --> accept["Acceptance<br/>accept"]
    accept -- "you accept" --> done(["Accepted:<br/>ready to publish"])
    accept -. "you send it back" .-> build
    accept -. "you send it back" .-> spec
```

| Stage | Command | What Claude does | Your part | Kept on the Server |
|---|---|---|---|---|
| Request | `start <request>` | Looks at what the module has, opens the change and asks the questions the spec depends on | Answer them | The change and its request |
| Spec | `spec` | Writes the requirements, who may run what, and the acceptance criteria | Approve it in the Console, or send it back | The spec, every version; your decision |
| Build plan | `plan` | Orders the work into tasks and designs the tests that prove each one | Approve it in the Console, or send it back | The plan, every version; your decision |
| Build | `build` | Creates, validates and tests each artifact, then tests everything together | | Each task's state, the build's notes, the test runs, what was created, changed and deleted |
| Review | `review` | Has the change reviewed independently against the spec and the rules | | The review |
| Acceptance | `accept` | Runs every test again and writes up the evidence | Accept it in the Console, or send it back | The acceptance summary; your decision |

Each command is `/logic-fabric:<command>`. After `start` you rarely type one: when a stage is done, Claude asks what
to do next, with the next step as the first choice. Run `/logic-fabric:status` at any time to see the stage, what
waits for you, the tasks done and open, the last test run, what was built, the address of the change's page in the
Console, and the next step.

### Request

```
/logic-fabric:start When an order over 10,000 is placed, route it to a sales manager for approval and tell the customer
```

Claude first looks at the module's changes: if the request belongs to one that is already open, it takes that one
up instead of opening another. Run `start` with no request to take up where you left off. In a folder that works on a
solution, `start` and `status` show the solution's changes and those of its modules.

For new work, Claude reads what already exists: the artifacts the request touches and what references them, the
data involved, the permissions and roles, what the design environment offers to import. It then opens the change on
the Server, with your request in your own words, and tells you its number and the address of its page in the
Console. It asks the questions the spec can't do without (who may run it, thresholds, which records, what happens
on failure) in one message, and saves the request with what it found and your answers. Nothing in the module is
changed in this stage.

### Spec

`spec` writes the spec in your business's words and Logic Fabric terms:

- the data model, with every entity, property and value set checked against the module or declared new;
- the permissions and roles the change needs;
- one requirement per behaviour (`REQ-1`, `REQ-2`, ...), each naming the artifact that will do it, for example the
  flow `ApproveOrder`;
- an access statement for every entry point (an API operation, an MCP tool, an agent, a job, an event handler, a
  process people start): who may run it, under which condition, and what a refused caller is told;
- acceptance criteria with concrete values: *Given a Gold customer's order of 12,000, when it is placed, then it
  waits for a sales manager and the customer is told.*

Claude checks the spec (criteria for every requirement, nothing named that doesn't exist, no "to be decided"), saves
it on the Server, asks for your approval, gives you the address of the change's page, and stops (see
[Approvals](#approvals)).

### Build plan

`plan` turns the approved spec into the build plan, one task per artifact, in the order they can be built (the
Server's own build order): dependencies and security first, then value sets and the data model, blocks before the
flows that call them, processes, agents, and last what runs or exposes them (jobs, event handlers, API paths, MCP
tools), the access zones, and journeys and pages. Each task lists its inputs, outputs and errors, its access rule,
its tests and when it is done. A change to an existing artifact lists what references it. A solution's plan orders
its modules first - the module that is used before the one that uses it - and says each task's module; deleting
something there names the module it is in (`Delete Entity OrderLine in sales: ...`).

The plan also designs the tests: every acceptance criterion, the boundaries (10,000 and 10,001), the failures, and
for every access rule a caller who may run it and one who may not. And it names what only people can do in the
Console (an instance to add to the design environment, a role to assign), so you see that work before you approve.
What no test can reach (a page, a journey, a task a person completes) is listed as checked by hand, with the steps and
the expected result: someone tries it in the design environment, and what they saw is kept with the change.

The plan's summary tells you what will exist, what changes, what runs on its own once built, what is deleted, and
the risks. Claude saves it, asks for your approval and stops, as for the spec.

### Build

`build` works through the tasks in order. For each one, Claude reads how the kind is written from the Server's
knowledge base, creates or changes the artifact through the authoring server, has the Server validate it and fixes
what it reports, writes the task's tests into the change's test suite, and runs them in the design environment. Each
suite keeps the user it runs as, as the plan you approved names them, so one run of everything tests each persona's
access as that persona. It marks each task done on the Server as it goes, and notes what is worth knowing later; the
Server records what the change created, changed and deleted, and each test run.

When every task is done, Claude validates the whole module and runs every test suite, including those of earlier
changes, then hands the change to the review.

If a task still fails after three attempts, Claude stops, marks it blocked with the error and tells you. If the
build needs something the plan doesn't have (a new artifact, a changed input, a data model change, a delete), Claude
saves a new version of the plan and asks you to approve it again: the Server puts the change back to its plan
stage, and nothing more is built until you do.

### Review

`review` gives the change to a reviewer agent that sees the artifacts, the spec and the plan, but not Claude's
opinion of its own work. It checks them against the spec, the plan, the Server's validation and the knowledge base's
rules. A change to who can run what also gets a security review. Claude saves the findings as the change's review,
each with its severity, where it is, the rule, the evidence and the fix. Every blocker or major finding is fixed:
the change goes back to the build, and is reviewed again.

### Acceptance

`accept` runs every test again and writes the acceptance summary: what was built, each acceptance criterion with
its evidence, the test totals and the review's verdict. It then asks you to accept, and stops. From then on nothing
of the change can be altered until you decide, on the change's page in the Console:

- **Accept** closes the change. Its tests stay in the module as its regression tests, and the module is ready for
  you to publish a version and release it, in the Console. A version takes the module's whole draft, so the Server refuses
  it while another open change has work there (an older Server publishes it): Claude tells you which changes those are.
- **Request Changes** sends it back, to the build or to the spec, with what should change. Back to the spec, the
  spec and the plan are approved again before anything is built.

### Quick changes

A change of at most two artifacts with no data model change is a quick change: it has no plan. The tasks go at the
end of the spec, and the spec's approval opens the build. A change is opened as quick, or not; it doesn't become one
later, and one that outgrows it is given up and opened again as a full change.

### Giving a change up

To stop a change for good, tell Claude. It lists what the change has built, takes out what the change created if you want
that, notes what stays, and gives you the change's page: an approver chooses **Cancel Change** there, with a reason.
Cancelling undoes nothing by itself. To put a change aside instead, just leave it: `start` takes it up again.

### Changing or removing what a change built

An accepted change is closed. To change or remove what it built, start a new change. When a plan deletes an
artifact, it names it on a line of its own (`Delete Block HandlingFee: <reason>`) and a task first checks that
nothing references it. A test of an earlier change is removed the same way
(`Delete test <suite> / <test>: <reason>`, or `Delete test suite <suite>: <reason>` for a whole suite), never because
it fails, and rewritten only by a line of its own
(`Change test <suite> / <test>: <reason>`).

### Approvals

An approval is yours, never Claude's, and you give it in the Console.

When a spec, a plan or a finished change is ready for you, Claude asks the Server for your decision, gives you the
address of the change's page (`https://<your Server>/logic/modules/<module id>/changes/<number>`) and stops. The
Server also puts a notification in your Console feed. On the page:

- the document's tab shows the version that waits, its fingerprint, and what changed since the version you decided
  on before;
- **Approve** lets the change go on; **Request Changes** sends the document back, with a comment that says what
  should change. At the acceptance the two are **Accept** and **Request Changes**, which then asks whether the
  change goes back to its build or to its spec.

Then tell Claude to go on. It reads your decision from the Server: after an approval it starts the next stage, and
after a comment it revises the document from what you wrote and asks again.

A decision is a person's. The Server takes one only from someone signed in to the Console in a browser who is an
**approver of the module**: a member of its Approvers or Administrators team (the module's page, Teams), or a Tenant
Administrator. Someone who may only edit the module can't decide. A solution's change takes an approver of every module of
the solution. **A module Claude creates for you has one approver at first, the user Claude is signed in as**: if someone
else approves, add them to its Approvers team straight away, or they can't decide the change, or cancel it, from then on.
The Server refuses one from the sign-in Claude works with, from a personal access token and from an
automation client, so Claude can't approve its own plan, whatever it is asked and whichever client it runs in.
Saying "approved" in the chat approves nothing: Claude gives you the address again.

Each decision is on a version: the Server records the document's version and fingerprint, who decided, when, and
the comment. A new version of an approved spec or plan needs your approval again.

### What the Server holds

The Server holds the workflow itself, for every client and every session. The plugin has no hooks and checks
nothing on your machine: its commands and skills tell Claude how to work, and the Server refuses what the workflow
doesn't allow.

- In a change, Claude can change the module (create, change, delete, import, generate) only while the change is in
  its build stage, which it reaches only through your approvals: the spec's and the plan's (the spec's alone, for a
  quick change). Reading is always allowed; tests also run during the review and the acceptance.
- The build is always against what you approved. Saving a new version of the spec puts the change back to its spec
  stage, and a new version of the plan back to its plan stage; what was asked of you about the old version is
  withdrawn.
- A delete goes through only when the approved plan names it, or when the change created the artifact itself. The
  same holds for the tests of earlier changes, removed or rewritten, and for the module's dependencies. The plan's
  line names the kind and the whole name: `Delete Entity OrderLine: <reason>` lets the entity `OrderLine` go, not
  `Order`, and no flow of that name.
- The build can't be handed to the review while a task is neither done nor blocked, and your acceptance can't be
  asked for without the review and the acceptance summary. Both also need a run of every test suite made since the
  module last changed. A test that still fails is fixed, or named with why it is left: in the note of the move to
  the review (the change's Activity) and in the review itself.
- While a change waits for your acceptance, nothing of it changes. An accepted or cancelled change takes nothing
  more.
- Every decision is yours, made in the Console (see [Approvals](#approvals)). You can also cancel an open change
  there, with a reason; what it built so far stays in the module ([Giving a change up](#giving-a-change-up)).

**Making the workflow mandatory.** The rules above apply to edits made in a change. Whether an agent may also edit
a module *outside* any change is the module's own setting, off by default. To require a change for every edit an
agent makes, open the module's **Changes** tab in the Console and switch on **Require a change**, in the list's
toolbar; it asks you to confirm. From then on the Server refuses an agent's edit that belongs to no change, from
this plugin or any other client that works through the authoring server. People's edits in Studio are never
affected.

What this doesn't cover: the Server's own generation when it is started outside the authoring server (from the
command line, or Generate from documents in Studio) isn't part of a change. And the workflow holds an agent to what you approved;
what keeps a module safe is still who may edit it, and that nothing reaches an environment before you publish and
release it.

### Where a change is kept

On the Server, with the module. Nothing of it is written to your folder: the Console shows it all, to everyone who
may read the module.

- The **Changes** tab of the module's page lists every change, with its stage or the decision it waits for, tasks
  done, tests passed, who opened it and its last activity. Three tiles above the list count the changes that wait
  for a decision, those in progress and those done, and filter it.
- A change's page shows what waits for you at the top and, in tabs, the Overview (stage, tasks, tests and artifacts
  as figures, the request, every decision with its comment), the Spec, the Plan with its tasks and their state, the
  Tests (the runs, and the tests the change wrote), the Artifacts it created, changed and deleted, the Review with
  the acceptance summary, and the Activity: every step, note and decision.

A change belongs to the module, not to a session or a machine: start it in one client and take it up in another,
or let a colleague take it up, with `/logic-fabric:start`.

## Document a module

`/logic-fabric:document` changes nothing in the module, runs at any time, and writes the business requirements
document of the module as built: its processes, flows, business rules, data model, APIs, agents and tools, jobs,
events, integrations, configurations, security and journeys, in plain business language. With a modernization's
working notes (below), it is the one thing the plugin writes to your disk: `docs/<module>-requirements.md` in your
folder, or the file or folder you name. It is
Markdown, or Word or PDF when you add `word` or `pdf`, for example `/logic-fabric:document pdf`. The plugin makes
the Word file itself. It prints the PDF with Microsoft Edge, Google Chrome or Chromium; with none of them, it writes
an HTML page that you can print to PDF from a browser.

The Word and PDF files start with a contents page, with page numbers (Word asks to update them when it opens the
file). Each business process is drawn as a BPMN diagram, and is also saved next to the document as a `.bpmn` file,
which BPMN tools such as Camunda Modeler or bpmn.io open and edit.

You can also just ask, for example "Which flows write to Order, and who may run them?".

## Modernize a legacy application

`/logic-fabric:modernize <folder>` moves an existing application to a Logic Fabric solution. Claude reads the
application's folder on your machine - its database schema (a live database through the solution's design
environment, or the DDL scripts in the folder), its database code (T-SQL, PL/SQL, PL/pgSQL, MySQL), its C#, VB.NET
and Java code, and screenshots of its screens - and writes a **conversion report**: what the application holds, the
artifact proposed for each part of it, each citing the files and lines it comes from, what needs a person, and the
questions for you. It then opens a change of the solution (creating the solution first, when you say so) with the
report as its request, and the change goes on through the usual stages: the spec, the plan, the build, the review -
whose coverage table says of every row of the report whether it was built, deferred or refused - and your
acceptance.

- **Nothing of the application is run.** The plugin never builds, runs or loads its code, and never sends its SQL to
  a database. Its scripts (`inventory.mjs`, `scrub.mjs`, `report.mjs`, plain Node) list and outline the files, and
  check and split the report.
- **The code stays on your machine.** Claude reads it with the model your client uses, under your organization's
  agreement with that model's vendor; the report records which agent and model read it. The Logic Fabric Server
  receives only the report, the facts it cites and the screenshots, with every connection string's password, key,
  token and other secret replaced by `«secret:n»` first; the Server checks again and refuses a change's text that
  still holds one (`DocumentHoldsSecret`).
- **Large applications** (over 300,000 lines) are modernized in phases (`--areas`), one change per phase, one after the
  other. You agree the phases first; each has its own notes and report, and what one defers is carried to the next, until
  the last leaves nothing open.
- Its working notes are kept in the application's folder, in `.logic-fabric/modernization/` (git-ignored), so a new
  session, or a colleague with the folder, takes up where it stopped. Once the change is open, the change is the record.

Options: `--solution <name>` (the target solution), `--areas <globs>` (the folders to read), `--screens <folder>`
(where the screenshots are, when they aren't in the application's folder).

## What's in the plugin

| Part | Names | Purpose |
|---|---|---|
| Skills | `authoring`, `artifacts`, `testing`, `modernizing` | The workflow, the change and its rules; how to build each kind of artifact with the authoring server's tools; tests; moving a legacy application to a solution |
| Commands | `start`, `spec`, `plan`, `build`, `review`, `accept`, `status`, `test`, `document`, `server`, `modernize` | The stages, where changes stand, running tests, the requirements document, which Server and module the folder works on, and a legacy application's modernization |
| Agents | `explorer`, `reviewer`, `security-reviewer`, `documenter`, `legacy-reader` | Specialists: the first three read the module and write nothing, the documenter writes the requirements document, the legacy reader reads a legacy application's files and nothing else |
| MCP server | `logicfabric` | Your Logic Fabric Server's authoring endpoint (`/mcp/authoring`), over HTTP and signed in as you: every module you may work on, each call naming its module |

The plugin does not include or host a server, it has no hooks, and it holds no copy of the artifact grammar: the
Server's knowledge base documents every kind of artifact, and Claude reads it from your Server, so it always matches
your version.

## Troubleshooting

| What you see | What to do |
|---|---|
| `/mcp` shows `logicfabric` as needing authentication, or the server lists no tools | You aren't signed in, or your sign-in ended. In `/mcp`, select it and choose Authenticate (Codex: `codex mcp login logicfabric`). |
| The server can't be reached, or the wrong Server answers | The plugin's setting names another address: `/plugin`, Logic Fabric, its options (`https://<your Server>/mcp/authoring`); in Codex and Copilot, run `setup` again. Then reconnect in `/mcp`, or restart the client. |
| Claude asks which module, every time | The folder has no `.logic-fabric.json`, or it names no module: `/logic-fabric:server` picks one and writes it. |
| "There is no module '...' you can work on" | The module's name is wrong, it was renamed, or you may not read it (a sign-in for one module covers only it). `/logic-fabric:server` lists the ones you can. |
| "You may only read module '...'" | You may read the module but not edit it. Ask its owner or your administrator for the permission, or sign in again with write access. |
| The module tools are listed, but none for changes (`ListChanges`, `OpenChange`) | Your Logic Fabric Server doesn't keep changes: the workflow needs a version that does. Ask your administrator. |
| Claude says the change still waits, but you decided | Tell it to go on, or run `/logic-fabric:status`: it reads your decision from the Server. |
| The change's page shows nothing to approve | Nothing waits for a decision (its Overview says what the change waits for), or you aren't an approver of the module: a module administrator adds you on its page (Teams, Approvers, Add Members). |
| `[ChangeRequired]` | The module takes agents' edits only in a change (its owner switched that on). Run `/logic-fabric:start` to open a change or take one up. |
| `[ChangeNotInBuild]` | The module changes only while a change is being built. `/logic-fabric:status` shows what the change waits for: usually your approval, in the Console. To run the tests there already are meanwhile, `/logic-fabric:test` offers to leave the change for the run and take it up again. |
| `[ChangeAwaitingAcceptance]` | The change waits for your acceptance, and nothing of it changes until then. Accept it or send it back, in the Console. |
| `[ChangeStage]` | The step doesn't fit the change's stage, for example a plan before the spec is approved. `/logic-fabric:status` shows the stage and the next step. |
| `[ChangeTasksOpen]` | The build isn't over: a task is still open. Claude finishes it, or marks it blocked with what blocks it. |
| `[DeleteNotListed]` | The approved plan doesn't name that delete. Claude adds its line to the plan and asks you to approve the plan again. |
| `[RewriteNotListed]` | The approved plan doesn't name the earlier test that would be rewritten, or the earlier suite that would run as another user. Claude adds its line to the plan and asks you to approve the plan again, or writes a new test instead. |
| `[ChangeTestsNotRun]` | The change's tests haven't all run since the module last changed. Claude runs every suite and repeats the step. |
| `[ChangeTestsFailing]` | Tests fail in the latest run, or a suite couldn't run as its user. Claude fixes them in the build, or asks you whether to go on with them named and explained. |
| `[ChangeClosed]` | The change is accepted or cancelled. Further work on what it built is a new change: `/logic-fabric:start`. |
| `[ChangeConflict]` | Someone else wrote the change at the same moment. Claude reads it again and repeats the step. |
| `[DocumentHoldsSecret]` | A request, document, note or text file holds what looks like a secret, at the line the message names. Claude puts `«secret:1»` in its place and sends it again; nothing secret is kept with a change. |
| `[ChangeDecisionNeedsPerson]` | A decision was tried with a sign-in that isn't a person's in a browser. Decide on the change's page in the Console, signed in yourself. |
| A change is refused with `StaleRevision` | Someone changed the artifact, in Studio perhaps. Claude reads it again and redoes its change on what is there. |
| A test can't run: the design environment isn't running, or an import finds no source | That is Console work: start the design environment, or add the instance to it, then tell Claude to go on. |
| "The module has no design environment" | Its tests run there, and a change leaves its build only with a run of every suite. Create one in the Console, on the solution's page when it has several modules, or on the module's page (Create Design Environment) when it is alone in its solution, then tell Claude to go on. |
| "A logic module holds no personas, journeys, views, experiences or pages" | Those are built in the solution's experience module. Claude builds them there; if the solution has none, a solution's change creates it when its plan says so, or add one on the solution's page in the Console (Add Module), then tell Claude to go on. |
| `[ModuleNotListed]` | A new module isn't in the approved plan. Claude adds its line (`Create module <name>: <reason>`) and asks for your approval again. |
| "names an artifact of the module ..." | A call named another module's artifact. Claude makes the call on that module. |
| "references an entity of another module" | A lookup can't cross a module: entities that look each other up live in one data model of one module. Claude keeps the other record's key instead, or moves the entities together - a change to the spec. |
| A solution's change can't be decided by its module's approver | It takes an approver of every module of the solution. If the change created a module, add the approver to that module's Approvers team too (its page, Teams): until then only its creator, or a Tenant Administrator, can decide on it. |
| A long tool call (a run of the tests that first starts the design environment) ends with no answer, or "response completed without a reply" | Something between you and the Server ended a response that took too long, or the client's own limit on a tool call did (Codex: `tool_timeout_sec` in `.codex/config.toml`, which `setup` writes). Tell Claude to run it again: the environment is usually up by then. A Server from 2026-12-05 on says that a call still runs while it does. |
| Tests that run as someone else are listed as "Not run" | The suite's user is missing or deactivated in the design environment, or you don't have the module's Run As right: the suite's result says which. Make or reactivate the user in the design environment's Users, or have the right granted in the Console. If the user is gone for good, choose another with the same groups, roles and access zone in the Test Center (the suite's Details, Run As). Then tell Claude to run the tests again. Until then the suite counts as failing, though the test totals leave it out. |
| "Access denied" | Claude acts as you. Ask the module's owner or your administrator for the permission you need. |

## Privacy and license

The plugin sends your requests only to your own Logic Fabric Server, signed in as you; the client you use keeps the
sign-in, and the plugin never sees it. Credentials of
the systems a module integrates with stay in the design environment's instances and never reach Claude. See the
Flowon [privacy policy](https://www.flowon.com/privacy-policy). Use of the plugin is subject to the Flowon software
license in [LICENSE](LICENSE) and requires a Logic Fabric subscription.
