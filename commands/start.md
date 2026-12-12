---
description: Start a Logic Fabric change from a request, or take an open one up - find the module's changes, discover what the module has, open the change on the Server and ask the questions the spec depends on.
argument-hint: "<what the business needs>"
---

Follow the `logic-fabric:authoring` skill. The request: $ARGUMENTS

1. **The Server and the module.** Read `.logic-fabric.json` at the root of the folder you work in, and call
   `ListModules`.
   - If the `logicfabric` server lists no tools, or says it needs authentication, the user isn't signed in: follow
     `/logic-fabric:server`, which says how they sign in, in their browser. Never sign in for them, and never ask
     for a token.
   - If the folder names no module yet (no `.logic-fabric.json`, or no `module` in it), let the user pick one of
     `ListModules`' list and write it, as `/logic-fabric:server` does. A module that doesn't exist yet can't be
     created from here: the user creates it in the Console (Modules, then New), with its design environment, and
     says when it's there; then list again. Create nothing another way.
   - If the folder's module isn't in `ListModules`' list, or its `server` isn't the Server in the list's urls, say
     so and follow `/logic-fabric:server`: the folder was set up for another Server, or the user can't work on that
     module.

   Say in one line which Server and module the change will be on: a change opened on the wrong one is a change to
   cancel. Every module tool you call from here on names that module in its `module` argument. To work on another,
   `/logic-fabric:server`.
2. **The module's changes.** Call `ListChanges`.
   - It names an active change (`active`): call `GetChange`. If the request is that change's work, or no request was
     given, go on with that change from its `next` instead of opening another. Its `attachments` are the documents
     it was made from: read those the work needs (`ReadChangeAttachment`), and attach any new one the user gives.
   - Another open change is this request's work (opened in an earlier session, or by a colleague): ask, then
     `ResumeChange`, and go on from its `next`.
   - No request was given and nothing is active: show the open changes and ask which to take up, or what is needed.
   - Otherwise the request is new work. If a change is active, say that the new one becomes the active change and
     the other stays open as it is, and ask before going on.
3. **Discover, read-only**: what the module has (`ListArtifacts`), the artifacts the request touches
   (`ReadArtifact`) and what references them (`GetArtifactDependants`), the modules it depends on
   (`GetModuleDependencies`), what its design environment offers to import (`ListImportSources`), and the tests it
   has (`ListTestSuites`). Use the `logic-fabric:explorer` agent for a broad sweep so this session stays small.

   If `ListImportSources` answers that the module has **no design environment**, say so before opening anything:
   its tests can't run without one, and a change leaves its build only with a run of every suite, so the change
   would stop there. A person creates one in the Console (the module's page, Create Design Environment). Ask
   whether to wait for it or to open the change now and build while it is made.
4. **Open the change**: `OpenChange` with a short title and, as its request, the user's words, unedited. Open it as
   a quick change (`quick: true`) only when what you found shows at most two artifacts and no data model change, and
   say so: a change is quick, or not, from here on. Tell the user the change's number and its Console address
   (`console` in the answer), where they can follow it.
   Then **attach the documents the request came with**: each file the user gave or pointed you to for it, and each
   text they pasted beyond the request itself (an email, rules typed out), with `about` saying what it is
   (`AddChangeAttachment`, then the command it answers; "Files" in the authoring skill). Say which were attached.
5. Ask the questions the spec can't be written without, in one message: who may run what, thresholds, which
   records, what happens on failure. Record the answers.
6. Save the `request` document from the template (`SaveChangeDocument request`): the request as given, the
   documents it came with (attached, by name; one that couldn't be attached, named as the user's), what exists
   today (including what could be reused), the questions with their answers, and the assumptions the user
   confirmed. A document the user gives with their answers is attached too.
7. Offer the next step as a choice in your question tool: write the spec (`/logic-fabric:spec`; "Offer the next
   step" in the authoring skill says how).

Change nothing in the module here: the Server takes no change to it before the build.
