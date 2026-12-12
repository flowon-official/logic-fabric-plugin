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
   `open` (or the one given: $ARGUMENTS). For each task, in order:
   1. Read what it depends on (`ReadArtifact`) and, for the first artifact of a kind, `GetArtifactSchema` and the
      knowledge base sections it names.
   2. Create or change the artifact as the `artifacts` skill says: its inputs, outputs and errors first, then its
      steps, then its execution policy when the task's `Access:` line makes it an entry point. Never leave a flow
      without steps.
   3. `ValidateArtifact`. Fix every error it reports and validate again, at most three times; then set the task
      blocked with the last error as its note (`UpdateChangeTask`) and stop.
   4. Write the task's tests into the change's suite (`AddTest`) and, for a block or a flow, `GenerateTests`; run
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
4. Something the plan doesn't have (a new artifact, a changed signature, a data model change, a delete, a rewrite
   of an earlier change's test) is a **plan amendment**: add it to the plan, keeping the ids of the tasks already there, save the new version
   (`SaveChangeDocument plan`; a quick change: its `spec`) and ask for its approval (`RequestApproval`), as
   `/logic-fabric:plan` does. The Server puts the change back to that stage and takes no change to the module until
   the owner approves; the tasks keep their states. Corrections inside a task's signature need none.
5. When no task is open: `ValidateModule` (nothing reported) - and, when the change edited another module of the
   solution or changed what one of them uses, `ValidateSolution` (`valid`, with no module left unvalidated) -, then
   a run of every suite (`RunTestSuites` with no names), which the Server records on the change as its latest run, with the tests that failed in it. Run it
   last: the Server takes the move to the review only after a run of everything made since the module and its
   tests last changed (`ChangeTestsNotRun`). Add a note of what wasn't run and why. A failure is fixed here, in the
   build. A task still blocked is the owner's call: ask whether to wait for it or to go on to the review without
   it.
6. When everything passes: `SetChangeStage review`, and offer the next step as a choice in your question tool: the
   review (`/logic-fabric:review`), or not now ("Offer the next step" in the authoring skill says how). A test
   that still fails and can't be fixed in this change (it waits for Console work, an instance, a decision) is the
   owner's call too: ask, and if they go on without it, name each in the move's note as the run names it
   (`<suite> / <test>`) with why it is left. The Server refuses the move while a failing test isn't named there
   (`ChangeTestsFailing`); a run with more than 50 failing tests can only be fixed.
