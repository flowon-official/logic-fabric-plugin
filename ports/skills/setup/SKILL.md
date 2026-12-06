---
name: setup
description: "Connect Codex or GitHub Copilot to the Logic Fabric authoring server in this repository, and install the workflow's agents. Run it once per repository, and again after the plugin is updated (Claude Code starts the server itself, and doesn't need it). Which Logic Fabric Server and module the repository works on is chosen afterwards, with the server skill."
argument-hint: "[module to pin for everyone]"
user-invocable: true
disable-model-invocation: true
---

Set up the Logic Fabric plugin in this repository for the client you are running in (Codex, or GitHub Copilot in the
CLI or Visual Studio Code). The workflow's skills expect the Logic Fabric authoring server under the name
`logicfabric`: never give it another name. The server is the Logic Fabric command-line tool, `lf mcp`, which runs on
the user's machine, signed in as the user. It keeps a sign-in per Logic Fabric Server and remembers, for each
working folder, the Server and the module the folder works on; its tools `ListServers`, `SelectServer` and
`SelectModule` choose them while it runs. So all that is set up here is the command: a change, its documents and its
approvals are kept by the Logic Fabric Server, not in the repository.

1. **The command-line tool.** Run `lf servers`: it lists the Logic Fabric Servers the user is signed in to, which
   also shows that `lf` is installed. If it isn't installed, give the user the command and stop:
   `dotnet tool install -g Flowon.LogicFabric.Cli` (it needs .NET 10). If it lists none, the user signs in
   themselves, in their own terminal: `lf login --server <the Logic Fabric Server's address>` (with
   `--name <a short name>` to pick it by, when they work with several), then approves the code it shows in the
   Console. Never sign in for them and never ask for a token.

2. **A pin, only if asked for.** Normally the files below name no Server and no module: each person's folder
   remembers what they selected. If the user gave a module's name after the skill's name, they want the repository
   pinned to it for everyone who works in it: add `"--module", "<module>"` to the server's arguments below (and
   `"--server", "<the Server's address>"` before it, when they name the Server too). A pinned server starts there in
   every session; another module can still be selected for one session.

3. **GitHub Copilot CLI**: write `.github/mcp.json` at the repository's root. Keep any other server it has; add or
   replace `logicfabric`:

   ```json
   {
     "mcpServers": {
       "logicfabric": {
         "type": "local",
         "command": "lf",
         "args": ["mcp"],
         "tools": ["*"]
       }
     }
   }
   ```

   **Visual Studio Code** reads `.vscode/mcp.json` instead, with the servers under `servers`, `"type": "stdio"` and
   the folder named, since it may start the server elsewhere: `"args": ["mcp", "--folder", "${workspaceFolder}"]`.
   Write the same server there when the user works in Visual Studio Code. Don't write a `.mcp.json` at the
   repository's root: Claude Code reads that file too, and its plugin already starts the server.

   Then tell the user: Copilot loads a repository's MCP servers only from a trusted folder (it asks the first time);
   restart Copilot, and `/mcp` shows the server's state. Copilot reads the plugin's agents itself.

4. **Codex**: write the server into `.codex/config.toml` at the repository's root, keeping everything else the file
   has and replacing a `[mcp_servers.logicfabric]` table already there:

   ```toml
   [mcp_servers.logicfabric]
   command = "lf"
   args = ["mcp"]
   startup_timeout_sec = 30
   tool_timeout_sec = 600
   ```

   `tool_timeout_sec` is how long Codex waits for one tool call (60 seconds unless it is set): a run of a module's
   tests that first starts its design environment takes longer than that.

   Don't use `codex mcp add` for it: that writes the user's own configuration, for every repository. Then:
   - Copy the workflow's agents into the repository: every file in this plugin's `ports/codex/agents/` (the plugin's
     folder is three folders above this `SKILL.md`) into `.codex/agents/` at the repository's root, replacing the
     `logic_fabric_*.toml` files already there. A plugin can't install Codex agents itself, so the copies don't follow
     plugin updates: running this skill again after an update refreshes them.
   - Tell the user that Codex reads a repository's `.codex/` folder (the server and the agents) only once they trust
     the project, and to restart Codex.

5. Check the connection if the `logicfabric` tools are already listed in this session: call `ListServers`.
   Otherwise say that the server starts with the client's next start. If it answers with a `problem` (not signed in,
   a Server that can't be reached), say what it says and how to sign in (above), and stop; don't retry in a loop.

6. Tell the user what comes next: the `server` skill chooses the Logic Fabric Server and the module this repository
   works on (no restart is needed for it; where the client doesn't show the module's tools afterwards, one restart
   does, and the choice is remembered), and the `start` skill finds the module's open changes, or opens a new one
   for a request.

These files name only the command (and a pinned module's name, if asked for), never a secret: `lf` keeps the user's
sign-ins in its own profile. They can be committed, so that everyone working in the repository gets the same server,
each signed in as themselves.
