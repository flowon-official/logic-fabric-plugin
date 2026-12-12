# Spec: <title>

**Module:** <module> · **Design environment:** <name> · **Request:** the change's `request`

## 1. Context
<problem, who it serves, in scope, out of scope>

## 2. Glossary
| Business term | Logic Fabric name |
|---|---|

## 3. Data model
| Data model (Relational, Documents or Graph) | Entity | Property | Type | New or existing | Purpose |
|---|---|---|---|---|---|

Value sets: <ValueSet: value = label, ...>
Data protection: <entity.property: its classification or sensitivity, or none>

## 4. Security
| Permission, role, group or service | New or existing | Who holds it | Purpose |
|---|---|---|---|

Access zones (whenever users are needed: a user exists only in an access zone, and signs in through it):
| Access zone | New or existing | Callers (people, applications) | Sign-in and strength | Trust level and channel | Exposes (capability sets) |
|---|---|---|---|---|---|

Personas (who the access statements talk about, for tests that run as someone else):
| Persona | Principal of the design environment | Access zone | Roles |
|---|---|---|---|

## 5. Requirements
### REQ-1 <name>
Kind: <artifact kind> `<Name>`
When <trigger>, <the system> shall <behaviour>.

**Access** (entry points only): who may run it <permission and the roles that hold it>, under which condition
<business condition>, and what a refused caller is told <error code and message>.
Internal artifacts: "internal, called only by <artifacts>".

AC-1.1 Given <concrete values>, when <action>, then <concrete result>.
AC-1.2 ...

## 6. Integrations
<each external REST or GraphQL API, MCP server or agent: the design environment's instance it is imported from, the
operations used, and what happens when it fails; or none>

## 7. Non-functional requirements
- Time budgets, audit, error messages, safe to run twice, what agents and API clients may call.

## 8. Assumptions and open questions

<A quick change only (it has no plan): end the spec with the three sections below, written as the plan template
writes them. Leave them, and this note, out of every other spec.>

## Tasks
**Test suite:** `<Suite>` (this change's tests)

- [ ] T-01 <task>                                                                  REQ-1
      Done when: <...>

## Deletions and rewritten tests
None.

## Tests
| Test | Proves | Makes | Calls | Expects | Stubs |
|---|---|---|---|---|---|
