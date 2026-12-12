---
description: Run the module's tests, or some of them, in its design environment, and show what failed and why.
argument-hint: "[suite or test names]"
---

Follow the `logic-fabric:testing` skill. Run what was given ($ARGUMENTS: suites by name, or tests by name within the
change's suite), or everything: `RunTestSuites` with no names runs every suite of the module. A run is one
module's: in a folder that works on a solution, or in a solution's change, run it in each module that matters -
the module the user named, or each module the change edited (`tests.modules` in `GetChange`) - and say the
result module by module.

For each failure show the failing assertion, expected and actual, and the likely cause. A failure is fixed in the
artifact, in the build, never by changing the assertion.

A run made in your active change is recorded on it by the Server: the change shows its latest run's totals
(`GetChange`, and its page in the Console). After a run of only some tests, say that the change now shows that run,
and that a run of everything comes before the review and before the acceptance - for a solution's change, in each
module it edited.

A run executes the module's logic in its design environment, on its real stores, and keeps what a test's cleanup
doesn't remove. In a change, the Server takes a run in the build, review and acceptance stages
(`[ChangeNotInBuild]` before that: there is nothing built to test yet). With no active change it runs at any time.
