---
description: Turn the approved spec into an ordered build plan with its tasks and tests, save it on the Server and ask the owner to approve it in the Console.
argument-hint: "[what to change in the plan]"
disable-model-invocation: false
---

Follow the `logic-fabric:authoring`, `logic-fabric:artifacts` and `logic-fabric:testing` skills. The build plan of
your active change. What the user wants changed, if they said so: $ARGUMENTS

1. Call `GetChange`. With no active change, say so and offer `/logic-fabric:start`. Then, by where the change stands:
   - A quick change has no plan: its spec holds the tasks (`/logic-fabric:spec`). Say so and stop.
   - `spec`: the spec isn't approved yet, and the plan is written for the spec the owner approved. Say what waits.
   - `plan`, and nothing waits: write the plan (step 2). If the owner sent it back, their comment in `decisions`
     says what to change: revise from it. If a plan is saved already because the spec was approved again, revise it
     for the spec as it reads now; a plan that needs no change is asked about again as it is (step 6).
   - `plan`, and the plan waits for the owner (`waitingFor`): unless the user asked for a change to it, say that it
     waits, give the Console address again and stop.
   - `build` or `review`: the plan is approved. A new version is a **plan amendment**: it puts the change back to
     `plan`, and nothing more is built until the owner approves it. Amend it when the build needs something the
     plan doesn't have, or the user asked to. Keep the ids of the tasks it has: their states are kept by id.
   - `acceptance` or closed: nothing can be saved. Say so.
2. Read the approved spec (`ReadChangeDocument spec`; its first line names the version, which goes in the plan's
   header), knowledge base topic `14-build-order`, and `GetArtifactSchema` for each kind the plan makes.
3. Write the plan from the template - `plan` for a module's change, `plan-solution` for a solution's (step 4a
   says what differs): the header (the spec's version, and the change's test suite, named as the
   testing skill says), the summary for approval, the deletions, then one task per artifact, in the build order:
   module dependencies; permissions, roles, groups and services; the capability tags, capability sets and access
   zones the spec names (step 4); value sets; data types and input types; data models
   and their entities; queries, full-text and file models; what is imported (external APIs, MCP servers, agents);
   knowledge sources and document extractors; configurations, resources and notifications; event
   definitions; blocks (what others call first); flows (callees first); processes; logic agents (after what they
   call, before what runs them); then what runs or exposes them
   (jobs, event handlers, API paths, MCP tools, recipes); journeys, with their personas, views and pages, in the
   solution's experience module (each such task names that module), then the `Experience` that opens them - its
   menu, home page, sign-in and phone tab bar (knowledge base `19-page-building`, "The order of the work"): pages
   with no experience have no site to open in, so a plan that makes pages makes the experience, or changes the one
   the module has so its menu reaches them; and a last task that validates the module - the
   solution too, when the module is in one with other modules - and runs every suite.
4. **A task is a line the Server reads**: `- [ ] T-01 <title>`, then two spaces or more before the requirement it
   serves (`REQ-2`). The id is `T-`, digits and at most one small letter (`T-07a`), each id once, every box empty.
   Under the line, indented: inputs, outputs and errors with their types; the `Access:` line (entry point with its
   authorization, condition and error code, or internal and why); what it depends on; the acceptance criteria its
   tests prove; done-when. And:
   - A change to an existing artifact lists what references it (`GetArtifactDependants`), and the tests of earlier
     changes that cover those are part of what must still pass.
   - An import (`ImportExternalArtifact`, `ImportDataModelTables`) names the instance it comes from. Work the
     authoring server can't do (an instance to add to the design environment, a role to assign, a version to
     publish) is a task marked `Console:` that says who does it and where; the build blocks it and asks.
   - **Every deletion, and every rewrite of an earlier change's test, gets a line of its own** under
     `## Deletions and rewritten tests`, as the Server reads it: `Delete <kind> <name>: <reason>` for an artifact,
     with the kind as `ListArtifacts` names it right before the name (`Delete Flow Order` lets no entity named
     `Order` go); `Delete test <suite> / <test>: <reason>` for a test that is removed;
     `Delete test suite <suite>: <reason>` for a whole suite, which takes every test in it (list them in the task
     that deletes it, not in the line: the Server doesn't read a line over 2,000 characters);
     `Change test suite <suite>: runs as <user>, <reason>` for an earlier change's suite that gets another user, or
     its first (`Generated_Flows`, when a flow now asks for rights); `Change test <suite> / <test>: <reason>` for one
     whose steps or assertions change, or that is renamed; `Remove dependency <module>: <reason>` for a dependency.
     The name whole, before the colon. And a task that first checks nothing references what goes. The Server refuses a
     delete or a rewrite no line names, unless the change created what it touches.
   - **Users need an access zone.** Whenever the change needs users (a persona, a user task's assignee, a person or
     an application calling an entry point), the plan creates the access zones they come through, each with the
     capability sets that say what it exposes, unless the module has them already (a zone that fronts experiences
     is the solution's experience module's: knowledge base `11-journeys`). A user exists only in an access
     zone: the `Console:` task that makes the personas' test users names each user's zone and depends on its task, so
     the zones come early, right after the security tasks, and the users can be made while the rest is built. In
     the design environment those test users are its workbench users (a name, the module's groups and roles), which
     never sign in: the task asks for no sign-in provider, only the users and the Run As right. A set
     that names a capability (`names`) waits for it; select by module, kind and tags to build it early. A spec that
     needs users and names no zone is completed here: add the zones and say so in the summary.
   - The Server's own generation is used only by a task that says so and holds its blueprint, in a fenced block
     under the task.
4a. **A solution's plan** (the `plan-solution` template) differs in these, and only these:
   - Its header names the solution and **the modules it edits or creates, the one that is used first**: common
     modules, then the feature modules that name their artifacts, then the experience module, then the analytics
     module (knowledge base `15-solutions`, `20-analytics`).
   - **Every task says its module**, in its title, and the tasks are grouped `### <module>: <layer>`, module by
     module in that order, the layers of step 3 inside each. Ids run across the whole plan (`T-01` ... once each).
     A task that uses another module's artifact names it with that module (`common:Approve`) and depends on the
     task that makes it; the using module's `AddModuleDependency` task comes before it.
   - **A new module** gets a line of its own under `## Modules to create`, as the Server reads it -
     `Create module <name>: <reason>`, `Create experience module <name>: <reason>`,
     `Create analytics module <name>: <reason>` (one in a solution at most) - and a first task that creates
     it (`CreateModule`). The Server refuses to create a module no line names. Right after it comes a `Console:` task
     that puts who approves this change into the new module's Approvers team: only its creator can decide on it until
     then, and a solution's change needs an approver of every module. Leave it out only when the user who builds is also
     who approves; say in the summary who that is.
   - **Every delete, rewrite and removed dependency names its module**, after the name and before the colon:
     `Delete <kind> <name> in <module>: <reason>`, `Delete test suite <suite> in <module>: <reason>`,
     `Change test <suite> / <test> in <module>: <reason>`,
     `Change test suite <suite> in <module>: runs as <user>, <reason>`,
     `Remove dependency <dependency> from <module>: <reason>`. A line without a module lets nothing go in a
     solution's change.
   - What moves to a common module is three tasks, in order: create it there, point each user at it, delete the old
     one (with its delete line).
   - The tests table has a **Module** column: a test is in the suite of the module that holds what it calls, and
     the change's suite exists in each module it edits.
   - The last task validates each module edited and the solution (`ValidateSolution`), and runs every suite **in
     each module edited**: the Server takes the review only then.
5. Add the plan's `## Tests` table: one row per test of the change's suite, named by the acceptance criteria it
   proves, with the user its suite runs as (a persona's suite, `<Suite>_As<Persona>`, runs as the persona's user; "no
   one" only for what asks for no one's rights), the data it makes, what it calls, what it expects and its stubs;
   every case the testing skill's table asks for per kind; and for each entry point an allowed and a refused caller
   (the refused one as a persona the spec names). A criterion no test step can reach (a page, a journey, a user task
   completed) goes in the plan's `## Checked by hand` table instead, with the task that has a person check it before
   the last run ("Checked by hand" in the testing skill). A modernization change (its request is a conversion report):
   each task names the report's rows it builds (`R-012`), and each converted rule has a test whose description cites
   the legacy lines its expected values come from ("A modernization change" in the authoring skill).
6. `SaveChangeDocument plan`, then `RequestApproval plan`. Tell the user in a few lines what the plan does (what
   will exist, what changes, what runs on its own once built, the deletions, the Console work, the risks), give
   them the Console address from the answer, where they read it and approve it or send it back, and say that its
   approval opens the build. Then stop: the decision is the owner's ("Decisions are the owner's" in the authoring
   skill).
7. When the user says it is decided: `GetChange`. Approved: offer the next step as a choice in your question tool
   (start the build, `/logic-fabric:build`). Sent back: revise from the owner's comment (step 3) and ask again.
