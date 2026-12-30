---
description: Build the approved plan task by task - create, validate and test each artifact through the authoring server, marking each task on the Server - then run every test and hand the change to review.
argument-hint: "[task ID to resume from]"
disable-model-invocation: false
---

Follow the `logic-fabric:authoring`, `logic-fabric:artifacts` and `logic-fabric:testing` skills. The build of your
active change.

1. Call `GetChange`: the stage must be `build`. If it isn't, say what `next` says and stop: a decision waits for the
   owner (give the Console address), or the change is in `review` (`/logic-fabric:review` hands it back to the build
   when it found something to fix). The Server refuses changes to the module in any other stage anyway. If the
   owner sent the change back from its acceptance, their comment in `decisions` says what to fix.
2. Read what was approved, and build from it, not from memory: `ReadChangeDocument plan` and
   `ReadChangeDocument spec` (a quick change: its `spec` holds the tasks). Take the first task `GetChange` lists as
   `open` (or the one given: $ARGUMENTS). **In a solution's change each task names its module**: that is the
   `module` of every artifact, test and validation call the task makes, while the change's own tools
   (`GetChange`, `UpdateChangeTask`, `AddChangeNote`, `SetChangeStage`) name the solution in `solution`. A task
   that creates a module calls `CreateModule` with the solution, the name and the kind its plan line says
   (`Create module <name>: ...`); without that line the Server refuses (`ModuleNotListed`), and it is a plan
   amendment (step 4). **Right after it, ask for the module's approver**: only the user who created it can decide on
   it so far, so if someone else approves this change they can't any more, until they are in its Approvers team (the
   new module's page, Teams, Approvers, Add Members). It is the plan's `Console:` task; without one, ask anyway. A
   task that adds a dependency on a module of the same solution gives no version.

   **In a solution's change, before the first edit or test run in each module**: `ListChanges` with that module. If it
   names an active change of yours (`active`), your edits there would go to that change and not to this one. Say so
   and ask, as a choice: leave it (`LeaveChange` with the module; it stays open, and `ResumeChange` takes it up again)
   and go on, or finish it first. Never build on past it. With no `active`, don't call `LeaveChange`: it would leave
   this change. If the module has someone else's change in its build, say that both build in the same draft.

   For each task, in order:
   1. Read what it depends on (`ReadArtifact`, in the module that holds it) and, for the first artifact of a kind,
      `GetArtifactSchema` and the knowledge base sections it names. What another module holds is named with that
      module's name and never copied (`BuildArtifactReference` with `ofModule`; `ValidateReference` checks it
      against that module's draft).
   2. Create or change the artifact as the `artifacts` skill says: its inputs, outputs and errors first, then its
      steps, then its execution policy when the task's `Access:` line makes it an entry point. Never leave a flow
      without steps.
   3. `ValidateArtifact`. Fix every error it reports and validate again, at most three times; then set the task
      blocked with the last error as its note (`UpdateChangeTask`) and stop.
   4. Write the task's tests into the change's suite (`AddTest`) and, for a block or a flow, `GenerateTests`; give each
      suite this makes the user the plan's "Runs as" column names (`SetTestSuiteRunAs`), and read its warning; run
      them (`RunTestSuites` with the suite and the tests' names). A failing test is fixed in the artifact, never in
      the assertion. Fix and run again, at most three times, then block the task as above. A test of an earlier
      change is rewritten (`UpdateTest`, a `SaveTestSuite` that says it otherwise) only when the plan has its
      `Change test` line: without one the Server refuses (`RewriteNotListed`), and it is a plan amendment (step 4).
   5. Set the task done: `UpdateChangeTask` with `done` and, as its note, what was built in one line. Don't save
      the plan again to tick its box: that is a new version, which the owner approves again. Add a note
      (`AddChangeNote`) for anything worth knowing later: a refusal and how it was resolved, a probe, a decision you
      took, a suspected platform defect.
   A document the user gives during the build (a sample record, a payload, an interface description) is attached
   to the change with `about` saying which task it is for (`AddChangeAttachment`; "Files" in the authoring skill).
   If it changes what was approved, it is a plan amendment (step 4), or a new spec.
3. A task marked `Console:` is the user's or an administrator's: say exactly what is needed, ask once whether it is
   done, set the task blocked with what is needed if not, and go on with tasks that don't depend on it ("Work the
   authoring server can't do" in the authoring skill).
   A task that **checks by hand** what no test can reach (the plan's `## Checked by hand`) is a person's too, once what
   it checks is built: give them the steps and what to expect, and add what they report as a note (`AddChangeNote`: the
   criterion, who checked, when, what they saw). As expected, the task is done; not as expected is a defect to fix
   here; not made, the task is blocked, saying so. Never report a check you were not told the result of.
4. Something the plan doesn't have (a new artifact, a changed signature, a data model change, a delete, a rewrite
   of an earlier change's test) is a **plan amendment**: add it to the plan, keeping the ids of the tasks already there, save the new version
   (`SaveChangeDocument plan`; a quick change: its `spec`) and ask for its approval (`RequestApproval`), as
   `/logic-fabric:plan` does. The Server puts the change back to that stage and takes no change to the module until
   the owner approves; the tasks keep their states. Corrections inside a task's signature need none. A **quick
   change** that comes to need more than two artifacts or a data model change isn't quick any more, and can't become a
   full one: say so, and offer to give it up and open a full change in its place ("Giving a change up" in the
   authoring skill), or to stay with what it can hold.
5. When no task is open: `ValidateModule` (nothing reported) for each module the change edited - and, when the
   module is in a solution with others, `ValidateSolution` (`valid`, with no module left unvalidated) -, then
   a run of every suite (`RunTestSuites` with no names), which the Server records on the change as its latest run, with the tests that failed in it. Run it
   last: the Server takes the move to the review only after a run of everything made since the module and its
   tests last changed (`ChangeTestsNotRun`). **A solution's change needs that run in each module it edited**
   (`RunTestSuites` naming the module, with no suite names; a module with no suite yet still gets its run, which
   runs nothing): `GetChange` lists the modules (`tests.modules`), with `toRun` on each that still needs it, and the
   refusal names them. Read each suite's result, not only the totals: a suite whose user can't be used didn't run, and
   counts as no test (the testing skill says what to ask for). Add a note of what wasn't run and why. A failure is
   fixed here, in the build. A task still blocked is the owner's call: ask whether to wait for it or to go on to the
   review without it.
6. Before the review, read the open comment threads on what the change made (`ListComments` with the change's
   number and `status` open, then on each artifact it changed; `GetChange` counts them and its `next` names those that
   mention you). Answer each that asks you or the build (`ReplyToComment`: what you did, or why not). What a thread
   asks that the plan doesn't have is a plan amendment (step 4) or the owner's call: say so in the reply, don't build
   it. Resolve a thread only if you opened it (`ResolveComment`); a person's thread is theirs to resolve. A Server
   without these tools has no threads: skip this step.
7. When everything passes: `SetChangeStage review`, and offer the next step as a choice in your question tool: the
   review (`/logic-fabric:review`), or not now ("Offer the next step" in the authoring skill says how). A test
   that still fails and can't be fixed in this change (it waits for Console work, an instance, a decision) is the
   owner's call too: ask, and if they go on without it, name each in the move's note as the run names it
   (`<suite> / <test>`, or `<suite>` alone for a suite that didn't run) with why it is left. The Server refuses the
   move while a failing test isn't named there (`ChangeTestsFailing`); a run with more than 50 failing tests can only
   be fixed.
