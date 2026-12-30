---
description: Choose the Logic Fabric module, or the solution, this folder works on - list the modules and solutions you may work on, on the Server the plugin connects to, pick one, and the folder remembers it in .logic-fabric.json. Also says how to sign in, or reach another Server.
argument-hint: "[module]"
---

The `logicfabric` server is your Logic Fabric Server's authoring server, reached over HTTP and signed in as the
user: every module they may work on, each module tool naming the module it works on in its `module` argument. The
folder remembers its module - or its solution, when it works on a solution's modules together - in
`.logic-fabric.json` at its root. What the user gave: $ARGUMENTS

1. **Where it is now.** Read `.logic-fabric.json` at the root of the folder you work in, if there is one: its
   `server` (the Logic Fabric Server's address), its `module` and its `solution`. Then call `ListModules`: the modules the user may
   work on, each with its `url` (the Server's address, then `/mcp/authoring/modules/<module>`).
   - If the `logicfabric` server lists no tools, or says it needs authentication, the user isn't signed in. They sign
     in themselves, in their browser: in Claude Code, `/mcp`, select `logicfabric`, then Authenticate; in the Claude
     desktop app, the sign-in it offers for the session's `logicfabric` server, or, if that doesn't take, `claude` in
     a terminal and `/mcp` there (the app and Claude Code keep one sign-in); in Codex, `codex mcp login logicfabric`
     in their own terminal; in GitHub Copilot, the client asks when it starts the server (`/mcp` in the Copilot CLI
     shows its state). Never sign in for them, and never ask for a token or a password.
   - When they say it is done, call `ListModules` again: the sign-in took only if the `logicfabric` server's own
     `ListModules` answers. Don't take their word, or a button they picked, for it. If its tools still aren't there,
     say the sign-in didn't take (a new session loads a server signed in since it started) and stop.
   - Work only with the `logicfabric` server's tools. Another MCP server that reaches the same Logic Fabric Server - a
     "Logic Fabric" connector added in claude.ai, say - is not the plugin's: it signs in apart, and the plugin's
     agents can't use it. Never go on with it instead; say the plugin's server isn't signed in.
   - If it can't be reached, or the address is wrong: the Server's address is the plugin's own setting. In Claude
     Code, `/plugin`, Logic Fabric, and its `server_url` option (`https://<the Server>/mcp/authoring`); in Codex and
     Copilot, the `setup` skill writes it into the repository. Then the server is reconnected (`/mcp` in Claude
     Code; a restart in Codex or Copilot).
2. **The Server.** The `logicfabric` server reaches one Logic Fabric Server: the one in `ListModules`' urls. If
   `.logic-fabric.json` names another (compare the host), the folder was set up for that one: say so. The user
   either points the plugin at that Server (step 1's setting), or picks a module of this one here, which the folder
   then remembers instead.
3. **The module, or the solution.** If the user named one, take it from `ListModules`' list (a solution: from
   `ListSolutions`'); otherwise show the modules grouped by their solution (name, description, kind), the folder's
   current choice marked, and let the user pick, as a choice in your question tool:
   - **a solution**, when the work is on its modules together - the usual choice for a solution with more than one
     module: common modules, feature modules, the experience, the analytics. Changes that span modules are opened on the solution,
     and each call names the module it works on;
   - **a module**, when the work stays inside it: a module alone in its solution, or one module of a larger one that
     this folder is for. A change of that module edits that module only.

   A solution that doesn't exist yet is created in the Console first (Solutions, then New), with its design
   environment - or by you, with `CreateSolution`, when the user says yes to it (`/logic-fabric:start`, step 1, says
   how); then list again. A module of an existing solution is created there too (Add Module on the
   solution's page) - or by a solution's change whose approved plan names it (`/logic-fabric:start`).
4. **Remember it.** Write `.logic-fabric.json` at the root of the folder, keeping any other key it has:

   ```json
   {
     "server": "https://<the Server's address, from the module's url>",
     "module": "<the module's name, as ListModules gives it>",
     "solution": "<the solution's name, as ListSolutions gives it>"
   }
   ```

   `module` when the folder works on one module, `solution` when it works on a solution; leave the other key out.

   It holds no secret. Committed, it gives everyone who works in the repository the same module, each signed in as
   themselves. A folder the client made for this session alone (the Claude desktop app's session with no folder
   chosen works in one under `scratch-workspaces`) is gone with the session, and the choice with it: say so, and
   suggest opening the project's folder and choosing there.
5. Tell the user, in one or two lines, which Server and which module or solution the folder now works on, and that
   the next session in this folder starts there. Then offer the next step as a choice in your question tool: where
   its changes stand (`/logic-fabric:status`), or a new change (`/logic-fabric:start`).

A change belongs to its home - a module, or a solution - on its Server. After choosing another, the active change
of the one before isn't this one's: read the state again (`ListChanges`, `GetChange`, with the new module or
solution) before going on with anything, and never carry a change's number, a document or an artifact's revision
over from the other.

Change nothing in a module here.
