---
description: Independent review of the change's artifacts against its approved spec and plan and the authoring rules; saves the review on the Server and hands findings back to the build.
argument-hint: "[artifact names, to review only those]"
disable-model-invocation: false
---

Follow the `logic-fabric:authoring` skill. The review of your active change, or a review of the named artifacts:
$ARGUMENTS

1. Call `GetChange`: the stage must be `review`. In `build`, the build isn't done: `/logic-fabric:build` finishes it
   and moves the change on. With no active change, review the artifacts that were named, report the findings in
   your reply, and skip the rest: there is no change to save them on.
2. Hand the review to the `logic-fabric:reviewer` agent with: the change's home (the module; for a solution's
   change, the solution and the modules it edited), the change's number, and the artifacts the change created,
   changed and deleted, each with its module (`artifacts` in `GetChange`). It reads the change's documents and the
   files the spec cites itself. Don't pass it your own opinion of the work. A document the user gives for the
   review (a sign-off, a test record) is attached to the change (`AddChangeAttachment`; "Files" in the authoring
   skill).
3. If the change touches who can run what (an execution policy, a permission or role, an API path, an MCP tool, an
   agent, a service, an external connection), also hand the same to the `logic-fabric:security-reviewer` agent.
4. The agents return their findings to you; they save nothing. Merge them into the `review` document (template in
   the `authoring` skill): one row per finding with severity, artifact (and its module, in a solution's change),
   path, rule, evidence, fix and status, and what `ValidateModule` reports - for each module the change edited -
   and what `ValidateSolution` reports in its header; and under `## Failing tests`, each test that fails in the change's
   latest run of every suite, as the run names it (`<suite> / <test>`, or `<suite>` alone for a suite that didn't
   run), with what it means for the change - the Server asks for the acceptance only when each is named there. A
   modernization change's review has its `## Coverage` table too, every row of the conversion report from the
   reviewer's. Save it: `SaveChangeDocument review`. Then open one comment thread per blocker or major finding on its
   artifact (`AddComment`: the artifact, the item its path names when there is one, and a text with the finding, its
   rule and its fix), so the module's people see it in Studio and on the change's Comments tab. Not for a minor
   finding, nor for one an open thread already has (`ListComments` on the artifact, `status` open). In a solution's
   change, on the module the artifact is in.
5. Every blocker or major finding is fixed, unless the owner chooses to accept it as a risk (ask them; it stays in
   the review as `accepted as a risk`, with their reason). To fix:
   1. `SetChangeStage build`, with a note that names the findings to fix. The module changes only in the build.
   2. Fix each in its artifact, validate it and run its tests, as the build does - in a solution's change,
      with no active change of your own on that module (`/logic-fabric:build`, step 2) -, and add a note of the fix
      (`AddChangeNote`). A fix that needs what the plan doesn't have (a new artifact, a changed signature, a delete)
      is a plan amendment, approved like any other (`/logic-fabric:build`, step 4).
   3. Run every suite again (`RunTestSuites` with no names; in a solution's change, in each module a fix
      edited), then `SetChangeStage review`, its note naming any failing test the owner chose to leave
      (`/logic-fabric:build`, step 7).
   4. Review again, only the artifacts the fixes changed, and save a new version of the `review` with each finding
      `fixed` or still `open`. On a fixed finding's thread, reply with the fix (`ReplyToComment`) and resolve it
      (`ResolveComment`; you opened it).
6. When no blocker or major finding is open, offer the next step as a choice in your question tool: the acceptance
   (`/logic-fabric:accept`), or not now ("Offer the next step" in the authoring skill says how).
