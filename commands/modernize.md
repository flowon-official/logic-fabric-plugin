---
description: Modernize a legacy application onto Logic Fabric - read its folder on this machine (schema, database code, C#, VB.NET, Java, screenshots of its screens), write a cited conversion report, and open a change of the target solution with the report as its request, for spec, plan, build, review and acceptance.
argument-hint: "<folder> [--solution <name>] [--areas <globs, for one phase>] [--screens <folder>]"
---

Follow the `logic-fabric:modernizing` skill, and the `logic-fabric:authoring` skill for the change it opens. The
legacy application and the options: $ARGUMENTS

The folder is read on this machine and nothing in it is run, built or loaded. What reaches the Logic Fabric Server is
the conversion report, the facts it cites and the screenshots, scrubbed of secrets first. The change it opens then
follows the usual stages: `/logic-fabric:spec` next.

With `--areas`, it is one phase of the application: its own working state, report and change, and what earlier phases
deferred is carried into it ("In phases" in the skill). Run it again with the next phase's folders once the one before is
accepted.
