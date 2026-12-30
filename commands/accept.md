---
description: Run every test again, write the acceptance summary with the evidence for each criterion, and ask the owner to accept the change in the Console. It asks; it never accepts.
disable-model-invocation: false
---

Follow the `logic-fabric:authoring` and `logic-fabric:testing` skills. The acceptance of your active change.

1. Call `GetChange`. Then, by where the change stands:
   - `review`, with its `review` saved and no blocker or major finding open other than those the owner chose to
     accept as risks: go on to step 2. Without that, the review comes first (`/logic-fabric:review`).
   - `review`, where the only open blocker or major finding is one the review says only the owner can decide (a
     requirement to add, defer or accept as a risk, not a defect to fix): go on to step 2, and put it first under the
     acceptance's open items as **the owner's decision**, with the choices the review gives. The owner decides it in
     the Console: accepting the change accepts it as a risk; sending it back to the build or the spec says which way.
   - `acceptance`: it waits for the owner already. Give the Console address again and stop.
   - Closed, or sent back: step 5.
   - Any earlier stage: say what `next` says and stop.
2. Run every suite (`RunTestSuites` with no names; the Server records the run on the change) and `ValidateModule` -
   for a solution's change, both in each module it edited (`tests.modules` in `GetChange` lists them), then
   `ValidateSolution`; for a module's change in a solution with other modules, `ValidateSolution` too.
   A failure goes back to the build: `SetChangeStage build`, fix it, and review what the fix changed
   (`/logic-fabric:review`) before coming back here. A failing test the owner chose to leave is named under
   `## Failing tests` of the `review`, as the run names it (`<suite> / <test>`, or `<suite>` alone for a suite that
   didn't run): save the review again if it isn't. The Server refuses the request without a run of every suite made
   since the module last changed (`ChangeTestsNotRun`), and while a failing test isn't named in the review
   (`ChangeTestsFailing`).
3. Write the `acceptance` document from the template: what was built (from `artifacts` in `GetChange`, in the
   owner's words), each acceptance criterion with its evidence (the test, its outputs, the records it made; for one
   checked by hand, who checked it, when and what they saw, from the build's notes), the test totals with the suites
   that didn't run beside them (the totals leave those out), what wasn't run and why, the review's verdict, and what
   is left open (risks the owner accepted, blocked tasks, Console work still to do, and the other open changes that
   already built in the same modules: step 5 says how to find them). Save it: `SaveChangeDocument acceptance`.
4. `RequestApproval acceptance`. The change is now at `acceptance`: nothing of it changes until the owner decides.
   Walk the user through the summary in a few lines and give them the Console address from the answer: there they
   accept the change, or send it back to the build or to the spec with what should change. A solution's change is
   accepted by an approver of every module of the solution, those it created included: say so if the user may not be
   one. Then stop. Never treat something said in the conversation as the acceptance: it is made in the Console
   ("Decisions are the owner's" in the authoring skill).
5. When the user says it is decided: `GetChange`.
   - **Accepted**: the change is closed, and no longer your active change. Tell the owner that its tests stay in
     the module as its regression tests, and what comes next outside this workflow: publishing a version of the
     module - releasing the solution, whose modules are released together - and deploying it to an environment, in
     the Console.
     **First look at what else a version would take along**: publishing takes the module's whole draft, and while
     another open change has work there the Server refuses it (`OpenChangeInDraft`, in the publish's log); an older
     Server publishes that work too, and says nothing. `ListChanges` with each module the version or the release
     holds, and with the solution (for a solution's release: every one of its modules, not only those this change
     edited); `GetChange` with its number and `summary` says whether an open one has built anything
     (`artifactsByKind`). Name each that has, with its stage: it is accepted, or given up ("Giving a change up" in the
     authoring skill), before the publish. With none, say so. When suites run as users, say that the release's test
     gate runs them as those users too: they stay active in the design environment. Offer to bring the requirements
     document up to date (`/logic-fabric:document`) and, when this was one phase of a modernization, to start the next
     (`/logic-fabric:modernize`; the request's `Phases` line lists them). Work after that, undoing it included, is a
     new change.
   - **Sent back to the build**: the owner's comment in `decisions` says what to fix. Offer the build
     (`/logic-fabric:build`); the review and the acceptance follow again.
   - **Sent back to the spec**: revise the spec from the owner's comment (`/logic-fabric:spec`). The spec and the
     plan are approved again before anything is built.
   - **Cancelled**: the change is closed. What it built stays in the module: list it (`artifacts` in `GetChange` with
     its number), and offer a new change that takes it out, if it isn't wanted.
   - **Still waiting**: say so, give the address again, and stop.
