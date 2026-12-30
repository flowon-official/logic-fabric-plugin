---
description: Run the module's tests, or some of them, in its design environment, and show what failed and why.
argument-hint: "[suite or test names]"
---

Follow the `logic-fabric:testing` skill. Run what was given ($ARGUMENTS: suites by name, or tests by name within the
change's suite), or everything: `RunTestSuites` with no names runs every suite of the module, each as its own user.
Give `runAs` only when the user asks to run a suite as someone else: it replaces every suite's own user. A run is one
module's: in a folder that works on a solution, or in a solution's change, run it in each module that matters -
the module the user named, or each module the change edited (`tests.modules` in `GetChange`) - and say the
result module by module.

A suite whose user is gone or deactivated, or that you may not run as, didn't run: name it with the reason its result
gives, beside the totals, which leave it out, and say what the testing skill says to ask the owner for.

For each failure show the failing assertion, expected and actual, and the likely cause. A failure is fixed in the
artifact, in the build, never by changing the assertion.

A run made in your active change is recorded on it by the Server: the change shows its latest run's totals
(`GetChange`, and its page in the Console). After a run of only some tests, say that the change now shows that run,
and that a run of everything comes before the review and before the acceptance - for a solution's change, in each
module it edited.

A run executes the module's logic in its design environment, on its real stores, and keeps what a test's cleanup
doesn't remove. In a change, the Server takes a run in the build, review and acceptance stages
(`[ChangeNotInBuild]` before that: there is nothing built to test yet). With no active change it runs at any time.

**Your change is still at its spec or plan**, and the user wants the tests there already are run now: the run is
possible outside the change. Say so and, on their yes: note the change's number and home; `LeaveChange` naming that home;
run; then `ResumeChange` with the number and the same home, at once and also when the run fails. If the run is refused
again, the module's edits now belong to your change on its solution: leave and resume that one the same way. Change
nothing in between, and say that this run isn't recorded on the change.
