---
description: Show where the module's Logic Fabric changes stand - stage, what waits for the owner, tasks, tests, what was built - with the Console address and the next step.
argument-hint: "[change number]"
---

Read the state from the Server; keep none of your own. Change nothing unless the user picks a step.

Start with one line saying which Logic Fabric Server and module this folder works on (`.logic-fabric.json` at its
root). If it names no module, or the `logicfabric` server can't be reached, isn't signed in or lists no tools, say so
and point to `/logic-fabric:server` instead of going on. Read only through the `logicfabric` server's tools, never
another server that reaches the same Logic Fabric Server.

1. `GetChange` with `summary` true (and the number, if one was given: $ARGUMENTS): the long lists counted, so a
   change of a hundred tasks still fits in one answer. For that change show:
   - its number, title and stage, and whether it is a quick change;
   - what waits for the owner (`waitingFor`), and the owner's decisions so far, each with its comment;
   - its **Console address** (`console`): where the owner reads it and decides;
   - the documents saved and their versions;
   - the tasks done, open and blocked (`taskStates`), and each blocked one with its note (`unfinishedTasks`);
   - the latest test run (passed of total, and when);
   - what it created, changed and deleted, by kind (`artifactsByKind`);
   - **what is next** (`next`).
   If it answers that you have no active change, say so and go on to step 2. The whole lists - every task, every
   artifact by name, the latest notes - are `GetChange` without `summary`, `only` naming the one the user asks
   for. A Server that answers `tasks` and `artifacts` instead of their counts doesn't take `summary` yet: count
   them yourself.
2. `ListChanges`: the module's other open changes in one line each (number, title, stage, what waits, tasks done),
   and whether the module takes agents' changes only in a change (`requireChange`). For another change that waits
   for a decision, `GetChange` with its number gives its Console address. Closed changes are listed only when the
   user asks (`includeClosed`).
3. Offer to take the next step as a choice in your question tool, not a question in your reply ("Offer the next
   step" in the authoring skill says how): the stage's command, taking another change up (`ResumeChange`), or, when
   a decision waits, nothing but the address. Another Server or module is `/logic-fabric:server`.

The Changes tab of the module's page in the Console shows the same for every change, to everyone who may read the
module.
