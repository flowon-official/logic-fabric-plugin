// How the Logic Fabric Server reads a change's documents: a plan's tasks, whether a line names something - by its kind
// and its name - to be deleted or changed, and whether a text mentions a test. A line-for-line copy of the Server's
// ChangeText (Flowon.LogicFabric.Server.Changes), kept here only so the tests can hold the plugin's templates to it.
// The plugin itself never reads a document this way: the Server does.

const normalize = (text) => text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

const isWord = (c) => /[A-Za-z0-9_]/.test(c);

const DELETE_VERBS = ['delete', 'deleted', 'deletes', 'deleting', 'deletion'];
const DELETE_OR_REMOVE_VERBS = [...DELETE_VERBS, 'remove', 'removed', 'removes', 'removing', 'removal'];
const CHANGE_OR_DELETE_VERBS = [
  ...DELETE_VERBS, 'change', 'changed', 'changes', 'changing', 'update', 'updated', 'updates', 'updating',
  'rewrite', 'rewrites', 'rewriting', 'rewritten', 'rename', 'renamed', 'renames', 'renaming', 'replace', 'replaced', 'replaces', 'replacing',
];

// The words that may stand between a kind and the name it is of: "the flow named Order", "the dependency on module Billing".
const SMALL_WORDS = ['the', 'on', 'of', 'to', 'named', 'called', 'module'];
const MAX_DELETE_LINE = 2000;
const MAX_KIND_WORDS = 8;

function task(line, section) {
  let at = 0;

  while (at < line.length && at < 3 && line[at] === ' ') { at++; }

  // "- [ ] " or "* [x] ": a list item with a checkbox.
  if (line.length < at + 6 || !'-*'.includes(line[at]) || line[at + 1] !== ' ' || line[at + 2] !== '[' || !' xX'.includes(line[at + 3])
    || line[at + 4] !== ']' || line[at + 5] !== ' ') {
    return null;
  }

  at += 6;

  const start = at;

  if (!line.startsWith('T-', at)) { return null; }

  at += 2;

  const digits = at;

  while (at < line.length && /[0-9]/.test(line[at])) { at++; }

  if (at === digits) { return null; }

  if (at < line.length && /[a-z]/.test(line[at])) { at++; }

  // The id is a word of its own: "T-05:" and "T-05 Create" are tasks, "T-05x9" isn't.
  if (at < line.length && isWord(line[at])) { return null; }

  const rest = line.slice(at).replace(/^[:.]+/, '').trim();
  const gap = rest.indexOf('  ');

  return { id: line.slice(start, at), title: (gap < 0 ? rest : rest.slice(0, gap)).trim(), section };
}

/** The plan's tasks, in its order: `{ id, title, section }`, an id met twice counted once. */
export function tasks(plan) {
  const found = [];
  const seen = new Set();
  let section = null;

  for (const line of normalize(plan).split('\n')) {
    if (line.startsWith('##')) {
      const heading = line.replace(/^#+/, '');

      // A second-level heading starts a part of the plan; the headings under it name the tasks' sections.
      section = line.length - heading.length > 2 && heading.startsWith(' ') ? heading.trim() : null;
      continue;
    }

    const one = task(line, section);

    if (one && !seen.has(one.id.toLowerCase())) {
      seen.add(one.id.toLowerCase());
      found.push(one);
    }
  }

  return found;
}

// The longest verb that stands at this place as a whole word ("deletes" before "delete").
function verbAt(line, at, verbs) {
  let longest = null;

  for (const verb of verbs) {
    if (line.slice(at, at + verb.length).toLowerCase() === verb && (at + verb.length === line.length || !isWord(line[at + verb.length]))
      && (longest === null || verb.length > longest.length)) {
      longest = verb;
    }
  }

  return longest;
}

// After the name: what may close it (a quote, emphasis, a bracket), then the colon or the line's end.
function ends(after) {
  let at = 0;

  while (at < after.length && '`\'"*_)]'.includes(after[at])) { at++; }
  while (at < after.length && (after[at] === ' ' || after[at] === '\t')) { at++; }

  return at === after.length || after[at] === ':';
}

// A kind's name as its letters and digits in lower case: BusinessProcess, "business process" and Business-Process are one.
const letters = (text) => text.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

// The text with no space around its slashes: "Orders / priced" and "Orders/priced" name the same test.
const slashes = (text) => text.replace(/[ \t]*\/[ \t]*/g, '/');

// Whether the kind's name is what stands before the name: the last words of what lies between the verb and the name,
// read as one word, the small words that may follow a kind passed over. No kind asked for: any.
function kindBefore(between, kind) {
  if (!kind) { return true; }

  // The words before the name, the nearest first.
  const words = (between.match(/[A-Za-z0-9]+/g) ?? []).reverse().slice(0, MAX_KIND_WORDS).map((word) => word.toLowerCase());

  for (let from = 0; from < words.length; from++) {
    let read = '';

    for (let to = from; to < words.length && read.length < kind.length; to++) {
      read = words[to] + read;

      if (read === kind) { return true; }
    }

    // Only a small word may stand between the kind and the name.
    if (!SMALL_WORDS.includes(words[from])) { break; }
  }

  return false;
}

function names(line, kind, name, verbs) {
  for (let at = 0; at < line.length; at++) {
    // A verb is a word of its own: where no word runs into it, and none runs on from it.
    if (at > 0 && isWord(line[at - 1])) { continue; }

    const verb = verbAt(line, at, verbs);

    if (verb === null) { continue; }

    const rest = line.slice(at + verb.length);
    const colon = rest.indexOf(':');

    // The name stands before any colon: what follows one is the reason.
    for (let found = rest.indexOf(name); found >= 0 && (colon < 0 || found < colon); found = rest.indexOf(name, found + 1)) {
      if ((found === 0 || !isWord(rest[found - 1])) && ends(rest.slice(found + name.length)) && kindBefore(rest.slice(0, found), kind)) { return true; }
    }
  }

  return false;
}

function named(approved, kind, name, verbs) {
  const whole = slashes((name ?? '').trim());

  if (!whole) { return false; }

  const wanted = letters(kind ?? '');
  const slashed = whole.includes('/');

  return normalize(approved).split('\n').some((read) => {
    if (read.length > MAX_DELETE_LINE) { return false; }

    const line = slashed ? slashes(read) : read;

    return line.includes(whole) && names(line, wanted, whole, verbs);
  });
}

/**
 * Whether a line of the approved text names the `kind` called `name` for deletion (`Delete <kind> <name>: <reason>`;
 * with `removes`, "Remove dependency <module>" too). The kind stands right before the name, in any spelling of its
 * words; a test is named with its suite (`<suite> / <test>`), whatever the spaces around the slash.
 */
export function namesForDelete(approved, kind, name, removes = false) {
  return named(approved, kind, name, removes ? DELETE_OR_REMOVE_VERBS : DELETE_VERBS);
}

/** Whether a line names the `kind` called `name` to be changed (`Change test <suite> / <test>: <reason>`) or deleted. */
export function namesForChange(approved, kind, name) {
  return named(approved, kind, name, CHANGE_OR_DELETE_VERBS);
}

/** Whether a text says `name` somewhere, whatever the spaces around a slash in it: how a note or a review names a failing test. */
export function mentions(text, name) {
  const whole = slashes((name ?? '').trim());

  return whole.length > 0 && slashes(text).includes(whole);
}
