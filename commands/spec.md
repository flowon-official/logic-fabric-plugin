---
description: Write the change's spec in the business's words and Logic Fabric terms, check it, save it on the Server and ask the owner to approve it in the Console.
argument-hint: "[what to change in the spec]"
disable-model-invocation: false
---

Follow the `logic-fabric:authoring` skill. The spec of your active change. What the user wants changed, if they said
so: $ARGUMENTS

1. Call `GetChange`. With no active change, say so and offer `/logic-fabric:start`. Then, by where the change stands:
   - `spec`, and nothing waits: write the spec (step 2). If the owner sent the spec or the change back, their
     comment in `decisions` says what to change: revise from it.
   - `spec`, and the spec waits for the owner (`waitingFor`): unless the user asked for a change to it, say that it
     waits, give the Console address again and stop.
   - `plan`, `build` or `review`: the spec is approved. Only change it when the user asked to, and say first what
     that does: a new version puts the change back to `spec`, the spec and then the plan are approved again, and
     nothing is built until they are.
   - `acceptance` or closed: nothing can be saved. Say so.
2. Read the `request` (`ReadChangeDocument request`), the change's files it stands on (`attachments` in `GetChange`;
   `ReadChangeAttachment`), and the latest `spec` when revising one. A document the user gives now is attached first
   (`AddChangeAttachment`; "Files" in the authoring skill). Write the spec from the template, in the business's words
   and Logic Fabric terms, citing a file by its name where a requirement comes from it:
   - the data model: each data model with its kind (knowledge base `06-data-model`, "Which kind of data model"),
     every entity, property and value set read with `ReadArtifact` or declared new, and what is personal or
     sensitive;
   - security: the permissions, roles, groups and services the change needs, existing or new, and the personas the
     access statements talk about, asking the user which principals of the design environment stand for them;
   - access zones, whenever users are needed - a persona, a user task's assignee, a person or an application calling
     an entry point: a user exists only in an access zone, and signs in through it, so with none no user can be made,
     not even a persona's test user. For each zone, existing or new: who comes through it (people, applications),
     its sign-in (required, optional or none) and strength, its trust level and channel, and what it exposes (its
     capability sets: which APIs, MCP tools, agents and experiences); and each persona's zone;
   - one requirement per behaviour (`REQ-n`), each naming its artifact kind and proposed name, following the
     module's existing names - in a solution's change, with the module it goes in (`<module>:<Name>`);
   - in a solution's change, **where it goes** (the template's section 10): for everything the change adds or
     reuses that more than one module is concerned with, the module it lives in and why, what is reused where it
     is, what moves to a common module, each new module and why it is one, and the dependencies the change adds.
     Place each thing by "How a solution is laid out" in the authoring skill: reuse first; what several modules use,
     in the module they all depend on; entities that look each other up, in one data model of one module;
   - an **access statement** for every entry point (who may run it, under which condition, what a refused caller is
     told), and "internal, called only by ..." for the rest;
   - acceptance criteria (`AC-n.m`) as Given / When / Then with concrete values;
   - integrations: each external API, MCP server or agent with the instance of the design environment it is
     imported from (`ListImportSources`), or the Console work it needs first.
   Choose artifact kinds as the `logic-fabric:artifacts` skill and the knowledge base describe; reuse what exists -
   in a solution, what exists in any of its modules, named where it is. A modernization change (its request is a
   conversion report, `/logic-fabric:modernize`): every requirement names the report's rows it comes from, and a
   row the spec leaves out is named with why ("A modernization change" in the authoring skill).
3. Run the spec checks: every requirement has criteria with concrete values; every entity, property, value and
   artifact it names exists or is declared new; every entry point has an access statement whose permissions and
   roles exist or are declared new; every persona, and every entry point a user calls, has an access zone that exists
   or is declared new; names are unique in their module; in a solution's change, nothing declared new exists
   already in another module of the solution, every thing more than one module uses has a module they all depend
   on, no lookup crosses a module, and no dependency points up or closes a cycle; no TBD. Fix what fails.
4. `SaveChangeDocument spec`, then `RequestApproval spec`. Tell the user in a few lines what the spec says (the
   requirements, what is new and changed, the access rules), give them the Console address from the answer, where
   they read it and approve it or send it back, and say what its approval opens: the build plan (the build, for a
   quick change). Then stop: the decision is the owner's ("Decisions are the owner's" in the authoring skill).
5. When the user says it is decided: `GetChange`. Approved: offer the next step as a choice in your question tool
   (write the plan, `/logic-fabric:plan`; or the build, `/logic-fabric:build`, for a quick change). Sent back:
   revise from the owner's comment (step 2) and ask again.

A **quick change** has no plan. Its spec ends with what a plan would hold, written as the plan template writes
it: the task list (`- [ ] T-01 ...`), the `**Test suite:**` line, the deletions and rewritten tests
(`Delete <kind> <name>: <reason>`, `Delete test suite <suite>: <reason>`, `Change test <suite> / <test>: <reason>`,
`Change test suite <suite>: runs as <user>, <reason>`; in a solution's change each with its module,
`Delete <kind> <name> in <module>: <reason>`), the tests table with who each test runs as, and what is checked by
hand. One approval covers it all.
