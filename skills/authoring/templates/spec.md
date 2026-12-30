# Spec: <title>

**Module:** <module> · **Design environment:** <name> · **Request:** the change's `request`
<A solution's change: **Solution:** <solution> in place of the module, then **Modules:** each module the change
touches or creates, the one that is used first.>

## 1. Context
<problem, who it serves, in scope, out of scope>

## 2. Glossary
| Business term | Logic Fabric name |
|---|---|

## 3. Data model
<In a solution, each table below has a **Module** column, and section 10 says where each new thing goes and why.>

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
| Persona | User of the design environment (the email its suite runs as) | Access zone | Roles |
|---|---|---|---|

## 5. Requirements
### REQ-1 <name>
Kind: <artifact kind> `<Name>` <in a solution: `<module>:<Name>`>
When <trigger>, <the system> shall <behaviour>.

**Access** (entry points only): who may run it <permission and the roles that hold it>, under which condition
<business condition>, and what a refused caller is told <error code and message>.
Internal artifacts: "internal, called only by <artifacts>".

AC-1.1 Given <concrete values>, when <action>, then <concrete result>.
AC-1.2 ...

## 6. Integrations
<each external REST or GraphQL API, MCP server or agent: the design environment's instance it is imported from, the
operations used, and what happens when it fails; or none>

## 7. The experience
<When the change builds or changes an experience module's pages; leave this section out otherwise.>

**Personas**: <each persona: who they are, the access zone they sign in through, the groups or roles it maps to; a
visitor who doesn't sign in, when there is one>

| Page | Route | For | Shows (and where from) | Does | REQ |
|---|---|---|---|---|---|
| <Orders> | </orders> | <Agent> | <the open orders, `sales:ListOpenOrders`, 20 a page, newest first, searchable by number> | <New order opens /orders/new; a row opens /orders/:id> | REQ-2 |

**Navigation**: <the experience's menu and phone navigation, its start page, and its sign-in, registration,
access-denied and error pages>
**Look**: <the brand as tokens (colours, fonts, spaces), the breakpoints, light and dark>
**Languages**: <the module's own language, and each language its texts are translated into and by whom (this build,
as a model's translation the translators confirm, or the translators); or none>

## 8. Non-functional requirements
- Time budgets, audit, error messages, safe to run twice, what agents and API clients may call.

**How it is judged**: <each result the business watches: what it is, what is measured and when it is recorded, which way
is better, a suggested target with its period, and by what it is broken down; or none>

## 9. Assumptions and open questions

## 10. Where it goes
<In a solution only; leave this section out for a module alone. One row for everything the change adds or reuses that
more than one module is concerned with, and for every new module. Reuse comes first: what exists in a module of the
solution is named there, never built a second time.>

| What | Kind | Module | New, existing or moved | Used by | Why there |
|---|---|---|---|---|---|
| <Status> | <ValueSet> | <common> | <existing: reused> | <sales, billing> | <both read it: the module they both depend on> |

New modules: <each new module, its kind (logic, experience or analytics), what it depends on, and why it is a module of its own;
or none>
Dependencies: <each dependency the change adds between modules, always from the module that uses to the one that is
used; or none>

<A quick change only (it has no plan): end the spec with the four sections below, written as the plan template
writes them. Leave them, and this note, out of every other spec.>

## Tasks
**Test suite:** `<Suite>` (this change's tests)

- [ ] T-01 <task>                                                                  REQ-1
      Done when: <...>

## Deletions and rewritten tests
None.

## Tests
| Test | Runs as | Proves | Makes | Calls | Expects | Stubs |
|---|---|---|---|---|---|---|

## Checked by hand
| Criterion | Why no test reaches it | Steps | Expect | Who |
|---|---|---|---|---|
