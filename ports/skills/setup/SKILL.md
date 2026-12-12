---
name: setup
description: "Connect Codex or GitHub Copilot to your Logic Fabric Server's authoring server in this repository, and install the workflow's agents. Run it once per repository, and again after the plugin is updated (Claude Code connects through the plugin's own setting, and doesn't need it). Which module the repository works on is chosen afterwards, with the server skill."
argument-hint: "[the Logic Fabric Server's address]"
user-invocable: true
disable-model-invocation: true
---

Set up the Logic Fabric plugin in this repository for the client you are running in (Codex, or GitHub Copilot in the
CLI or Visual Studio Code). The workflow's skills expect the Logic Fabric authoring server under the name
`logicfabric`: never give it another name. The server is your Logic Fabric Server's own authoring endpoint, reached
over HTTP: `https://<the Server's address>/mcp/authoring`. The user signs in to it in their browser, the first time
the client connects, and the client keeps that sign-in. Every module the user may work on is there, each call naming
its module; which module - or which solution - this repository works on is kept in `.logic-fabric.json` at its
root, written by the `server` skill. So all that is set up here is the address: a change, its documents and its approvals are kept by the
Logic Fabric Server, not in the repository.

1. **The address.** Take the Server's address the user gave after the skill's name; otherwise ask for it (the
   address they open the Console at, e.g. `https://contoso.logicfabric.example`). The endpoint is that address,
   without a trailing slash, followed by `/mcp/authoring`. Never ask for a token or a password: there is none to
   give.

2. **GitHub Copilot CLI**: write `.github/mcp.json` at the repository's root. Keep any other server it has; add or
   replace `logicfabric`:

   ```json
   {
     "mcpServers": {
       "logicfabric": {
         "type": "http",
         "url": "https://<the Server's address>/mcp/authoring",
         "tools": ["*"]
       }
     }
   }
   ```

   **Visual Studio Code** reads `.vscode/mcp.json` instead, with the servers under `servers`:
   `{"servers": {"logicfabric": {"type": "http", "url": "https://<the Server's address>/mcp/authoring"}}}`. Write the
   same server there when the user works in Visual Studio Code. Don't write a `.mcp.json` at the repository's root:
   Claude Code reads that file too, and its plugin already connects to the server.

   Then tell the user: Copilot loads a repository's MCP servers only from a trusted folder (it asks the first time);
   restart Copilot, and sign in in the browser page it opens (`/mcp` shows the server's state; in Visual Studio
   Code, Start the server in `.vscode/mcp.json` and it asks to sign in). Copilot reads the plugin's agents itself.

3. **Codex**: write the server into `.codex/config.toml` at the repository's root, keeping everything else the file
   has and replacing a `[mcp_servers.logicfabric]` table already there:

   ```toml
   [mcp_servers.logicfabric]
   url = "https://<the Server's address>/mcp/authoring"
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
     the project, to sign in once with `codex mcp login logicfabric`, in their own terminal in the repository's
     folder (it opens their browser), and to restart Codex.

4. Check the connection if the `logicfabric` tools are already listed in this session: call `ListModules`.
   Otherwise say that the server connects at the client's next start. If it says the user isn't signed in, or the
   Server can't be reached, say so and how to sign in (above), and stop; don't retry in a loop.

5. Tell the user what comes next: the `server` skill chooses the module or the solution this repository works on
   and remembers it in `.logic-fabric.json`, and the `start` skill finds its open changes, or opens a new one for a
   request.

These files name only the Server's address, never a secret: each client keeps the user's sign-in itself. They can be
committed, with `.logic-fabric.json`, so that everyone working in the repository gets the same server and the same
module or solution, each signed in as themselves.
