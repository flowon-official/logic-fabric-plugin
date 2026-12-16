---
description: Start a Logic Fabric change from a request, or take an open one up - find the open changes, discover what the module and its solution have, decide whether the work is one module's or the solution's, open the change on the Server and ask the questions the spec depends on.
argument-hint: "<what the business needs>"
---

Follow the `logic-fabric:authoring` skill. The request: $ARGUMENTS

1. **The Server, and the module or the solution.** Read `.logic-fabric.json` at the root of the folder you work in
   (its `module`, or its `solution` when the folder works on a solution's modules together), and call `ListModules`.
   - If the `logicfabric` server lists no tools, or says it needs authentication, the user isn't signed in: follow
     `/logic-fabric:server`, which says how they sign in, in their browser. Never sign in for them, and never ask
     for a token.
   - If the folder names neither yet (no `.logic-fabric.json`, or no `module` and no `solution` in it), let the user
     pick from `ListModules`' list and write it, as `/logic-fabric:server` does. A solution that doesn't exist yet
     is created in the Console (Solutions, then New), with its design environment - or, when the user asks you to,
     with `CreateSolution` (the template `Logic + Experience` unless they say otherwise; its design environment is
     then still created on the solution's page); a module of an existing solution can be created by the change
     itself (step 4). Create nothing another way. Moving a legacy application: `/logic-fabric:modernize`.
   - If the folder's module or solution isn't in the lists (`ListModules`, `ListSolutions`), or its `server` isn't
     the Server in the list's urls, say so and follow `/logic-fabric:server`: the folder was set up for another
     Server, or the user can't work on it.

   Every module tool you call from here on names the module it works on in its `module` argument. To work on
   another module or solution, `/logic-fabric:server`.
2. **The open changes.** Call `ListChanges` for the folder's module; when that module is in a solution with other
   modules, or the folder works on a solution, `ListChanges` with the solution's name in `solution` too. A module's
   list also names your active change on its solution (`solutionChange`): your edits to that module belong to it.
   - It names an active change (`active`): call `GetChange`. If the request is that change's work, or no request was
     given, go on with that change from its `next` instead of opening another. Its `attachments` are the documents
     it was made from: read those the work needs (`ReadChangeAttachment`), and attach any new one the user gives.
   - Another open change is this request's work (opened in an earlier session, or by a colleague): ask, then
     `ResumeChange`, and go on from its `next`.
   - No request was given and nothing is active: show the open changes and ask which to take up, or what is needed.
   - Otherwise the request is new work. If a change is active, say that the new one becomes the active change and
     the other stays open as it is, and ask before going on.
3. **Discover, read-only.**
   - **The solution's map**, when the module is in a solution with other modules (`ListSolutions`): its modules and
     their kind, what each depends on (`GetModuleDependencies`), and what the common modules - those the others
     depend on - hold that the request could reuse: value sets, data types, roles and permissions, entities, shared
     flows, access zones. Look for what the request needs in **every** module before treating it as new.
   - What each module the request touches has (`ListArtifacts`), the artifacts it touches (`ReadArtifact`) and
     what uses them, in their own module and in the solution's others (`GetArtifactDependants`), what the design
     environment offers to import (`ListImportSources`), and the tests there are (`ListTestSuites`).

   Use the `logic-fabric:explorer` agent for the sweep so this session stays small: give it the solution and its
   modules, or the one module.

   If `ListImportSources` answers that the module has **no design environment**, say so before opening anything:
   its tests can't run without one, and a change leaves its build only with a run of every suite, so the change
   would stop there. A person creates one in the Console (the module's page, Create Design Environment). Ask
   whether to wait for it or to open the change now and build while it is made.
4. **Choose the change's home, and open it.** From what you found ("Which home" in the authoring skill):
   - the work stays inside one module, changes nothing another module uses and needs no new module: **a module's
     change**, `OpenChange` naming that module in `module`;
   - it touches more than one module of the solution, adds or changes something shared (what a common module
     holds, or what another module uses), or needs a new module: **a solution's change**, `OpenChange` naming the
     solution in `solution`. It is decided by someone who may approve changes on every module of the solution:
     say so, so the user knows who is asked.

   Say in one line which Server and which module or solution the change will be on, and why that home: a change
   opened on the wrong one is a change to cancel, and a module's change can't be turned into a solution's later.
   If `OpenChange` has no `solution` argument, this Server keeps changes on modules only: say so, and plan the
   work as one change per module, the module that is used first.

   `OpenChange` takes a short title and, as its request, the user's words, unedited. Open it as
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
   today (including what could be reused, and in a solution which module holds it and which modules use it), the
   questions with their answers, and the assumptions the user confirmed. A document the user gives with their
   answers is attached too.
7. Offer the next step as a choice in your question tool: write the spec (`/logic-fabric:spec`; "Offer the next
   step" in the authoring skill says how).

Change nothing in the module here: the Server takes no change to it before the build.
