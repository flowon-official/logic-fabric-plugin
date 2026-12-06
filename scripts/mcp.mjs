#!/usr/bin/env node
// Starts the Logic Fabric authoring server for Claude Code: `lf mcp` (the Logic Fabric command-line tool's MCP
// server over stdio, signed in as the user), for the folder the session works in.
//
// `lf` keeps a sign-in per Logic Fabric Server, and remembers for each working folder which Server and module it
// works on. `lf mcp` starts there, and its own tools - ListServers, SelectServer, SelectModule - point it at another
// Server or module while it runs: the server's tools change at once, with no reconnect, and the folder remembers the
// choice. So all this launcher hands to lf is the folder (--folder): a plugin's server is started in a folder of
// Claude Code's choosing, and the one the session works in is CLAUDE_PROJECT_DIR.
//
// A folder can also pin where its sessions start, for everyone who works in it: LF_SERVER (a sign-in's name, or the
// Server's address) and LF_MODULE under "env" in .claude/settings.json (shared) or .claude/settings.local.json (one's
// own). Claude Code doesn't hand a folder's "env" to a plugin's server, so the launcher reads them there itself and
// passes them as --server and --module. A session can still select another; the next one starts at the pin again.
//
// Which Server and module a folder works on is the one thing kept on the client, and lf keeps it (~/.lf). A change,
// its documents, its approvals and its state are the Server's.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Claude Code's settings of a project, the first to name a variable first.
const SETTINGS = ['settings.local.json', 'settings.json'];

// What a pin may be: a module's name; a sign-in's name or a Server's address. Neither can be read as an option.
const PINS = {
  LF_SERVER: { option: '--server', is: /^[A-Za-z0-9][^\s]*$/, what: 'a sign-in\'s name or a Server\'s address' },
  LF_MODULE: { option: '--module', is: /^[A-Za-z_][\w.-]*$/, what: 'a module\'s name' },
};

// The "env" of each of the project's Claude Code settings files that can be read, with the file it came from. A file
// that can't be read is passed over, with a line on the error stream: the server still starts.
function settings(project) {
  const found = [];

  for (const name of SETTINGS) {
    const file = join(resolve(project), '.claude', name);

    if (!existsSync(file)) {
      continue;
    }

    try {
      const env = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))?.env;

      if (env && typeof env === 'object') {
        found.push({ file, env });
      }
    } catch (error) {
      console.error(`${file} couldn't be read (${error.message}), so nothing is taken from it.`);
    }
  }

  return found;
}

const project = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const args = ['mcp', '--folder', project];
const files = settings(project);

for (const [variable, pin] of Object.entries(PINS)) {
  const named = files.find(({ env }) => typeof env[variable] === 'string' && env[variable].trim());

  if (!named) {
    continue;
  }

  const value = named.env[variable].trim();

  if (!pin.is.test(value)) {
    console.error(`${named.file} names "${value}" (env.${variable}), which isn't ${pin.what}.`);
    process.exit(1);
  }

  args.push(pin.option, value);
}

// LF_CLI names the lf executable when it isn't on the PATH (a build of one's own, or a test's stand-in).
const child = spawn(process.env.LF_CLI || 'lf', args, { stdio: 'inherit', cwd: project, windowsHide: true });

child.on('error', error => {
  console.error(error.code === 'ENOENT'
    ? 'The Logic Fabric command-line tool (lf) isn\'t installed or isn\'t on the PATH. Install it with: dotnet tool install -g Flowon.LogicFabric.Cli, then sign in with: lf login --server <your Logic Fabric address>.'
    : `lf couldn't be started: ${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 0));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
