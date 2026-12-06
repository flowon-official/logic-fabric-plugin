---
description: Start a Logic Fabric change from a request, or take an open one up - find the module's changes, discover what the module has, open the change on the Server and ask the questions the spec depends on.
argument-hint: "<what the business needs>"
---

Follow the `logic-fabric:authoring` skill. The request: $ARGUMENTS

1. **The Server and the module.** If the `logicfabric` server offers no tools at all, `lf` isn't installed: give
   the user the command to run themselves (`dotnet tool install -g Flowon.LogicFabric.Cli`), have them reconnect
   the server, and stop.

   If it offers only `ListServers`, `SelectServer` and `SelectModule`, it reaches no Logic Fabric Server: follow
   `/logic-fabric:server`, which says how the user signs in (`lf login --server <the Server's address>`, in their
   own terminal). Never sign in for them, and never ask for a token.

   If it lists `ListModules` and the knowledge base tools but no module's tools, this folder works on no module
   yet:
   - List the modules the user can work on with `ListModules` and let them pick one. A module that doesn't exist yet
     can't be created from here: the user creates it in the Console (Modules, then New), with its design
     environment, and says when it's there; then list again. Create nothing another way.
   - `SelectModule` with the module's name. The server's tools become the module's at once, with no reconnect, and
     the folder remembers it; go on. (If your tool list still shows the old ones, list them again.)

   Say in one line which Server and module the change will be on (`ListServers` names them under `selected`)
   when the user is signed in to more than one Server: a change opened on the wrong one is a change to cancel. To
   work on another, `/logic-fabric:server`.
2. **The module's changes.** Call `ListChanges`.
   - It names an active change (`active`): call `GetChange`. If the request is that change's work, or no request was
     given, go on with that change from its `next` instead of opening another.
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
5. Ask the questions the spec can't be written without, in one message: who may run what, thresholds, which
   records, what happens on failure. Record the answers.
6. Save the `request` document from the template (`SaveChangeDocument request`): the request as given, what exists
   today (including what could be reused), the questions with their answers, and the assumptions the user
   confirmed.
7. Offer the next step as a choice in your question tool: write the spec (`/logic-fabric:spec`; "Offer the next
   step" in the authoring skill says how).

Change nothing in the module here: the Server takes no change to it before the build.
