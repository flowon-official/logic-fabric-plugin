# Acceptance: <title>

**Acceptance run:** <timestamp> · **Tests:** <passed>/<total> (a run of every suite) · **Suites not run:** <none, or each by name: the totals leave them out> · **Review:** <verdict>
**Module validation:** <ValidateModule: nothing reported; a solution's change: for each module it edited>
**Solution validation:** <ValidateSolution: valid; "not in a solution with other modules" for a module alone>

## What was built
<In a solution's change, each artifact with its module, and first the modules the change created.>

- Created: <artifacts, by kind and name>
- Changed: <artifacts, and what changed in each>
- Deleted: <artifacts, tests and dependencies, each with the plan's reason; or none>
- Blocked tasks: <task and what blocks it; or none>

## How each acceptance criterion was proven
| Requirement | Acceptance criterion | Evidence (suite / test, outputs, records) | Result |
|---|---|---|---|
| REQ-3 | AC-3.1 | <Suite> / AC-3.1 Gold order is approved: status Approved | passed |
| REQ-5 | AC-5.1 | Checked by hand: <who, when, what they saw> | passed |

## Tests by module
<A solution's change only: the latest run of every suite in each module it edited.>

| Module | Passed / total | Suites not run | Run |
|---|---|---|---|

## Not run
<Each test that wasn't run; for a suite that didn't run, every test of it, with what its result says.>

| Test, or check by hand | Why |
|---|---|

## Left open
- <a review finding the owner accepted as a risk, Console work still to do, anything the owner should know before
  publishing: another open change that already built in the same modules, by number and stage; or none>
