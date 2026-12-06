---
description: Choose the Logic Fabric Server, and the module, that this folder works on - list the Servers you are signed in to, pick one, pick a module. The tools change at once, with no reconnect, and the folder remembers the choice.
argument-hint: "[server] [module]"
---

The `logicfabric` server is the Logic Fabric command-line tool (`lf mcp`). It keeps a sign-in per Logic Fabric
Server, each under a name, and three tools of its own beside the Server's: `ListServers`, `SelectServer` and
`SelectModule`. What the user gave: $ARGUMENTS

1. **Where it is now.** Call `ListServers`. It answers with `selected` (the Server's name, its address and the
   module, or nothing when no Server is reached), `servers` (each sign-in: `name`, `url`, whether it is the default
   one, whether it is signed in, whether it is the one selected) and, when something is wrong, `problem`.
   - If the `logicfabric` server offers no tools at all, `lf` isn't installed: give the user the command to run
     themselves (`dotnet tool install -g Flowon.LogicFabric.Cli`), have them reconnect the server (`/mcp` in Claude
     Code; a restart in Codex or Copilot), and stop.
   - If it lists no sign-in, or not the Server the user wants: the user signs in themselves, in their own terminal,
     with `lf login --server <the Server's address> --name <a short name>` (the name is optional: it is the
     address's first label otherwise), and approves the code it shows in the Console. Never sign in for them, and
     never ask for a token or a password. When they say it is done, call `ListServers` again: no reconnect is
     needed.
2. **The Server.** If the user named one (by its sign-in's name or its address), take it. Otherwise show the
   sign-ins, the selected one marked, and let the user pick, as a choice in your question tool; with a single
   sign-in that is already selected, say so and go on to the module. Then `SelectServer` with `server`, and with
   `module` too when the user named one. Selecting a Server names no module unless one is given: a module is its
   Server's.
3. **The module.** Unless it was selected with the Server: `ListModules` (the Server's own tool, which lists the
   modules the user may work on), let the user pick, then `SelectModule` with `module`. A module that doesn't exist
   yet is created in the Console first (Modules, then New), with its design environment. `SelectModule` with no
   module goes back to the Server's own tools (its modules and the knowledge base).
4. **What the answer says.** `SelectServer` and `SelectModule` answer with where the server is `now` and with the
   `instructions` of the endpoint it reached: read them, they are that Server's and may differ from the last one's.
   The server's tools have changed already; if your list still shows the old ones, list them again. A refusal says
   why and that nothing changed (no such module, not signed in, the Server can't be reached): tell the user, and
   don't retry in a loop. If the answer has `pinned`, the folder's configuration names a Server or module of its
   own (`LF_SERVER`, `LF_MODULE`): the selection holds for this session, and the next one starts at the pin again.
   Say so, and where the pin is set (in Claude Code, `env` in the folder's `.claude/settings.json` or
   `.claude/settings.local.json`).
5. Tell the user, in one or two lines, which Server and module the folder now works on, and that the folder
   remembers it: the next session here starts there. Then offer the next step as a choice in your question tool:
   where the module's changes stand (`/logic-fabric:status`), or a new change (`/logic-fabric:start`).

A change belongs to its module on its Server. After selecting another Server or module, the active change of the
one before isn't this one's: read the state again (`ListChanges`, `GetChange`) before going on with anything, and
never carry a change's number, a document or an artifact's revision over from the other Server.

Change nothing in a module here.
