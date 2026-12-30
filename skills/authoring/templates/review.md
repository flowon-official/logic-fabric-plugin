# Review: <title>

**Reviewed:** <yyyy-mm-dd> · **Artifacts:** <list> · **Module validation:** <ValidateModule: nothing reported, or what; a solution's change: for each module it edited>
**Solution validation:** <ValidateSolution: valid, or what; "not in a solution with other modules" for a module alone>

| ID | Severity | Artifact | Path | Rule | Finding and evidence | Fix | Status |
|---|---|---|---|---|---|---|---|
| F-1 | Major | `<kind> <name>` <in a solution's change: and its module> | `/metadata/...` | <rule, "placement" or "spec"> | <what, a concrete input and the wrong result> | <fix> | open |

Status: `open`, `fixed` (reviewed again after its fix), or `accepted as a risk` (the owner's choice, with their reason
in the Fix column).

## Failing tests
<"None: every suite passes.", or one row for each test that fails in the latest run of every suite, named as the run
names it; a suite that didn't run (its user is gone or deactivated, or the Run As right is missing) has no tests in the
run and is named alone, `<suite>`. The Server asks for the acceptance only when each is named here.>

| Test | Why it fails | What it means for the change |
|---|---|---|
| `<suite> / <test>` <in a solution's change: and its module> | <...> | <what the owner accepts with it, and what makes it pass> |

## Coverage
<A modernization change only (its request is a conversion report): every row of the report, in its order.
Leave this part out of any other change.>

| Row | State | Artifact, or why not |
|---|---|---|
| R-001 | built | `Entity Customer` in `<module>` |
| R-014 | deferred | <why, and where it goes next: a later change, an area> |
| R-020 | refused | <why: the spec leaves it out> |

**Verdict:** <ready for acceptance | fixes needed (F-..)>
Categories with no findings: <...>. Could not check: <...>.
