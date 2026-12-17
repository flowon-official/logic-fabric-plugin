// The conversion report of a modernization: the request of the solution's change that /logic-fabric:modernize opens
// (G-22 §4.2). It has five parts - Source, Inventory, Mapping (rows R-nnn: a legacy element, the artifact proposed for
// it, its module, a confidence and its citations), Needs a person, Open questions.
//
//   node report.mjs draft <state> --solution <name> --module <logic module> [--agent <name>] [--model <name>] [--live <tables.json>]
//       writes <state>/report.md from <state>/inventory.json: its source, its inventory, and a row for each table (an
//       entity) and each value list a CHECK holds (a value set), at high confidence - the schema's rows. The agent adds
//       the code's and the screens' rows, what needs a person and the open questions.
//   node report.mjs check <state>
//       fails, saying why, when report.md isn't a report: a part missing, a row without its id, confidence or citation,
//       a citation of a file the inventory doesn't have or of lines past its end, a table or a screen no row names, or
//       pages proposed with no row for the experience that opens them (the legacy shell: its menu, start and sign-in).
//   node report.mjs facts <state>
//       checks the readers' facts (<state>/facts/A-nn.json: each fact's id, kind and citations, against the inventory)
//       and writes them, scrubbed first by the skill, as <state>/modernization-facts-<n>.json, each under 7 MB, to attach.
//   node report.mjs split <state>
//       writes <state>/request.md - the report itself, or, over 256 KB (the most a change's document holds), its
//       summary and each row's first line - and, when split, <state>/modernization-report.md, the whole report, to attach.
//
// It needs nothing but Node.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The most characters a change's document holds (the Server's ChangeDocuments.MaxLength). */
export const MAX_REQUEST = 256 * 1024;

export const PARTS = ['Source', 'Inventory', 'Mapping', 'Needs a person', 'Open questions'];

export const CONFIDENCE = ['high', 'medium', 'low'];

const MAPPING_HEADER = '| Row | Legacy element | Proposed artifact | Module | Confidence | Cited |';

/** A table's name as an entity's: Pascal case, singular, without a tbl or t_ prefix (Order_Lines → OrderLine). */
export function entityName(table) {
  const words = table.replace(/^(?:tbl|tb|t)_/i, '').replace(/^(?:tbl|tb)(?=[A-Z])/, '').split(/[_\s-]+|(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean);
  const pascal = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const last = pascal.pop() ?? table;

  return pascal.join('') + singular(last);
}

function singular(word) {
  if (/ies$/i.test(word) && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ss|us|is)$/i.test(word)) return word;
  if (/(sses|xes|ches|shes|zes)$/i.test(word)) return word.slice(0, -2);
  if (/s$/i.test(word) && word.length > 3) return word.slice(0, -1);
  return word;
}

/** The values a CHECK lists for a column: status IN ('A', 'B'); null when it lists none. */
export function checkValues(check) {
  const match = check.match(/^\(?\s*[`"[]?(\w+)[`"\]]?\s+IN\s*\(([^)]*)\)\s*\)?$/i);

  if (!match) {
    return null;
  }

  const values = [...match[2].matchAll(/'((?:[^']|'')*)'|(-?\d+(?:\.\d+)?)/g)].map((m) => m[1] ?? m[2]);

  return values.length ? { column: match[1], values } : null;
}

/** The report's first draft from the inventory: its source, its inventory, and the schema's rows. */
export function draft(inventory, { solution, module, agent = '<agent>', model = '<model>', live = [] }) {
  const t = inventory.totals;
  const rows = [];
  const next = () => `R-${String(rows.length + 1).padStart(3, '0')}`;

  // A table several scripts create (one per database dialect, say) is one entity, citing each script.
  const byName = new Map();

  for (const table of inventory.tables) {
    const key = table.name.toLowerCase();
    byName.set(key, [...(byName.get(key) ?? []), table]);
  }

  for (const tables of byName.values()) {
    const [table] = tables;
    const cite = tables.map((t) => `\`${t.file}:${t.lines[0]}-${t.lines[1]}\``).join(', ');
    const keys = tables.flatMap((t) => t.foreignKeys.map((fk) => entityName(fk.references.table)));
    const what = `Entity \`${entityName(table.name)}\`${keys.length ? ` (looks up ${[...new Set(keys)].map((k) => `\`${k}\``).join(', ')})` : ''}`;

    rows.push(`| ${next()} | Table \`${table.schema ? `${table.schema}.` : ''}${table.name}\` (${table.columns.length} columns) | ${what} | ${module} | high | ${cite} |`);

    const lists = new Map();

    for (const t of tables) {
      for (const check of t.checks) {
        const list = checkValues(check);

        if (list && !lists.has(list.column.toLowerCase())) {
          lists.set(list.column.toLowerCase(), { list, t });
        }
      }
    }

    for (const { list, t } of lists.values()) {
      rows.push(`| ${next()} | Check on \`${table.name}.${list.column}\`: ${list.values.map((v) => `\`${v}\``).join(', ')} | Value set \`${entityName(table.name)}${list.column[0].toUpperCase()}${list.column.slice(1)}\` | ${module} | high | \`${t.file}:${t.lines[0]}-${t.lines[1]}\` |`);
    }
  }

  for (const table of live) {
    const name = typeof table === 'string' ? table : table.name;
    const schema = typeof table === 'string' ? null : table.schema;

    rows.push(`| ${next()} | Table \`${schema ? `${schema}.` : ''}${name}\` (the design environment's database) | Entity \`${entityName(name)}\` (imported, unmanaged) | ${module} | high | \`database:${schema ? `${schema}.` : ''}${name}\` |`);
  }

  const languages = Object.entries(t.byLanguage).sort((a, b) => b[1].lines - a[1].lines).map(([l, v]) => `${l} ${v.files} files, ${v.lines.toLocaleString('en')} lines`);
  const skipped = Object.entries(t.skippedByReason).map(([reason, count]) => `${reason} ${count}`);

  return [
    `# Modernization of ${basename(inventory.source.folder)}: conversion report`,
    '',
    '## Source',
    '',
    '| | |',
    '|---|---|',
    `| Folder | \`${basename(inventory.source.folder)}\` |`,
    `| Commit | ${inventory.source.commit ? `\`${inventory.source.commit}\`` : 'not a git repository'} |`,
    `| Read by | ${agent}, ${model} |`,
    `| Date | ${inventory.source.date} |`,
    `| Solution | ${solution} |`,
    ...(inventory.source.areas ? [`| Areas | ${inventory.source.areas.map((a) => `\`${a}\``).join(', ')} |`] : []),
    '',
    'Nothing of the folder was run, built or loaded; it was read on the developer\'s machine. Only this report, the facts',
    'it cites and the screenshots reach the Server, with every secret replaced by «secret:n».',
    '',
    '## Inventory',
    '',
    `- Read: ${t.files} files, ${t.lines.toLocaleString('en')} lines${languages.length ? ` (${languages.join('; ')})` : ''}.`,
    `- Skipped: ${t.skipped}${skipped.length ? ` (${skipped.join(', ')})` : ''}.`,
    `- Tables: ${byName.size + live.length}${inventory.tables.length ? ` in DDL scripts` : ''}${live.length ? `${inventory.tables.length ? ', ' : ' '}${live.length} in the design environment's database` : ''}.`,
    `- Screens: ${t.screens}.`,
    '- Secrets scrubbed: <n> (the count scrub.mjs prints in step 6).',
    '',
    '## Mapping',
    '',
    'Confidence: **high** - read from the schema; **medium** - a fact a reader cited; **low** - inferred.',
    '',
    MAPPING_HEADER,
    '|---|---|---|---|---|---|',
    ...rows,
    '',
    '## Needs a person',
    '',
    '| # | What | Why | Cited |',
    '|---|---|---|---|',
    '',
    '## Open questions',
    '',
    '| # | Question | Rows |',
    '|---|---|---|',
    '',
  ].join('\n');
}

/** The report's parts, by their heading. */
function parts(report) {
  const found = new Map();
  const headings = [...report.matchAll(/^## (.+)$/gm)];

  headings.forEach((h, k) => {
    found.set(h[1].trim(), report.slice(h.index + h[0].length, k + 1 < headings.length ? headings[k + 1].index : report.length));
  });

  return found;
}

/** A table's rows: each a list of its cells, without the header and its rule. */
export function tableRows(text) {
  return text.split('\n')
    .filter((line) => /^\|.*\|\s*$/.test(line.trim()))
    .map((line) => line.trim().slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim()))
    .filter((cells, k, all) => k > 1 || (k === 1 && !/^-+$/.test(cells[0])) ? !/^:?-+:?$/.test(cells[0]) : false);
}

/**
 * The kinds of fact a legacy-reader returns (G-22 §4.1, step 4), `navigation` (the application's shell: its menu, start
 * screen and sign-in) and `screen`: a screenshot's description.
 */
export const FACT_KINDS = ['entity', 'validation', 'calculation', 'decision', 'stateChange', 'step', 'externalCall', 'scheduledJob', 'screenHandler',
  'navigation', 'permissionCheck', 'screen', 'unclear'];

/** The most bytes a facts file holds: a change's attachment holds 8 MB. */
export const MAX_FACTS_BYTES = 7 * 1024 * 1024;

/** What is wrong with an area's facts, as a legacy-reader returned them: none when each is whole and cites real lines. */
export function checkFacts(area, inventory) {
  const problems = [];
  const files = new Map(inventory.files.map((f) => [f.path, f]));
  const screens = new Set(inventory.screens.map((s) => s.path));
  const label = area?.area ?? 'An area';

  if (!Array.isArray(area?.facts)) {
    return [`${label} has no "facts" list.`];
  }

  const ids = new Set();

  for (const fact of area.facts) {
    const id = fact?.id ?? '(no id)';

    if (!/^F-\d{5,}$/.test(fact?.id ?? '')) problems.push(`${label}: a fact's id is "${id}": F-, the area's number, then three digits.`);
    if (ids.has(fact?.id)) problems.push(`${label}: ${id} is there twice.`);
    ids.add(fact?.id);

    if (!FACT_KINDS.includes(fact?.kind)) problems.push(`${label}: ${id}'s kind is "${fact?.kind}": one of ${FACT_KINDS.join(', ')}.`);
    if (!fact?.what) problems.push(`${label}: ${id} says nothing ("what").`);

    const cites = Array.isArray(fact?.cite) ? fact.cite : [];

    if (cites.length === 0) problems.push(`${label}: ${id} cites nothing.`);

    for (const ref of cites) {
      if (/^F-\d+$/.test(ref) || !/:\d/.test(ref) && !screens.has(ref)) {
        problems.push(`${label}: ${id} cites "${ref}": a fact cites file:line-line, or a screen.`);
        continue;
      }

      const problem = citationProblem(ref, files, screens);
      if (problem) problems.push(`${label}: ${id}: ${problem}`);
    }
  }

  return problems;
}

/** The areas' facts as files to attach, each under max bytes: [{ name, json }]. */
export function bundle(areas, max = MAX_FACTS_BYTES) {
  const files = [];
  let current = [];
  let size = 0;

  for (const area of areas) {
    const text = JSON.stringify(area);

    if (current.length > 0 && size + text.length + 2 > max) {
      files.push(current);
      current = [];
      size = 0;
    }

    current.push(area);
    size += text.length + 2;
  }

  if (current.length > 0) files.push(current);

  return files.map((list, k) => ({ name: `modernization-facts-${k + 1}.json`, json: `${JSON.stringify({ areas: list }, null, 1)}\n` }));
}

/** The citations of a cell: `path:12-30`, `path:12`, `path` (a screen or a file whole), `database:table`, or a fact F-nnnn. */
export function citations(cell) {
  return [...cell.matchAll(/`([^`]+)`|\b(F-\d{3,})\b/g)].map((m) => m[1] ?? m[2]);
}

/** What is wrong with a report against its inventory: none when it is a report. */
export function check(report, inventory, factIds = null) {
  const problems = [];
  const found = parts(report);
  const files = new Map(inventory.files.map((f) => [f.path, f]));
  const screens = new Set(inventory.screens.map((s) => s.path));

  PARTS.forEach((part) => {
    if (!found.has(part)) problems.push(`The part "## ${part}" is missing.`);
  });

  const mapping = found.get('Mapping') ?? '';

  if (found.has('Mapping') && !mapping.includes(MAPPING_HEADER)) {
    problems.push(`The mapping's table has the header ${MAPPING_HEADER}`);
  }

  const rows = tableRows(mapping);
  const ids = new Set();
  const cited = new Set();
  const named = [];
  const pages = [];
  let experience = false;

  for (const cells of rows) {
    const [id, legacy, proposed, module, confidence, cite] = cells;

    if (!/^R-\d{3,}$/.test(id ?? '')) {
      problems.push(`A mapping row has no id R-nnn: | ${cells.join(' | ')} |`);
      continue;
    }

    if (ids.has(id)) problems.push(`${id} is there twice.`);
    ids.add(id);

    if (cells.length < 6) {
      problems.push(`${id} has ${cells.length} cells: a row has six.`);
      continue;
    }

    if (!legacy || !proposed || !module) problems.push(`${id} names no legacy element, artifact or module.`);
    if (!CONFIDENCE.includes(confidence.toLowerCase())) problems.push(`${id}'s confidence is "${confidence}": high, medium or low.`);

    const refs = citations(cite);

    if (refs.length === 0) problems.push(`${id} cites nothing.`);

    for (const ref of refs) {
      cited.add(ref);
      const problem = citationProblem(ref, files, screens);
      if (problem) problems.push(`${id}: ${problem}`);
      if (factIds && /^F-\d+$/.test(ref) && !factIds.has(ref)) problems.push(`${id} cites ${ref}, which no reader returned.`);
    }

    named.push(legacy.toLowerCase());

    // A page is proposed for a screen; the experience that opens the pages is proposed for the legacy shell.
    if (/^experience\b/i.test(proposed)) experience = true;
    else if (/^page\b/i.test(proposed) || refs.some((ref) => screens.has(ref))) pages.push(id);
  }

  if (pages.length > 0 && !experience) {
    problems.push(`Pages are proposed (${pages.join(', ')}) but no row proposes the experience that opens them: add a row for the legacy application's `
      + 'shell (its main menu, start screen and sign-in) as "Experience `<Name>`" in the experience module, drawn by its pages '
      + '(shell "pages", its menu, home page, sign-in page, phone tab bar).');
  }

  for (const table of inventory.tables) {
    const name = table.name.toLowerCase();

    if (!named.some((legacy) => new RegExp(`\\b${name.replace(/[$]/g, '\\$')}\\b`).test(legacy))) {
      problems.push(`No row names the table ${table.name} (${table.file}:${table.lines[0]}).`);
    }
  }

  const needsPerson = found.get('Needs a person') ?? '';

  for (const screen of screens) {
    if (!cited.has(screen) && !needsPerson.includes(screen)) {
      problems.push(`No row cites the screen ${screen}, and it isn't under "Needs a person".`);
    }
  }

  return problems;
}

function citationProblem(ref, files, screens) {
  if (/^F-\d+$/.test(ref) || ref.startsWith('database:')) {
    return null;
  }

  if (screens.has(ref)) {
    return null;
  }

  const match = ref.match(/^(.+?):(\d+)(?:-(\d+))?$/);
  const path = match ? match[1] : ref;
  const file = files.get(path);

  if (!file) {
    return /[/\\.]/.test(ref) ? `it cites ${ref}, which the inventory doesn't have.` : null;
  }

  if (match) {
    const start = Number(match[2]);
    const end = Number(match[3] ?? match[2]);

    if (start < 1 || end < start || end > file.lines) {
      return `it cites lines ${start}-${end} of ${path}, which has ${file.lines}.`;
    }
  }

  return null;
}

/**
 * The request of the change: the report itself when it fits a document, else its summary - every part but the
 * mapping whole, and each mapping row's first line (its id, element, artifact, module and confidence) - with the whole
 * report kept as the attachment modernization-report.md.
 */
export function split(report, max = MAX_REQUEST) {
  if (report.length <= max) {
    return { request: report, attachment: null };
  }

  const note = '\n> The report is longer than a change\'s document holds: each row is shown by its first line, and the whole report, every row with its citations, is attached as `modernization-report.md`.\n';
  const lines = report.split('\n');
  const out = [];
  let inMapping = false;

  for (const line of lines) {
    if (/^## /.test(line)) {
      inMapping = line.trim() === '## Mapping';
      out.push(line);
      if (inMapping) out.push(note);
      continue;
    }

    if (inMapping && line.trim() === MAPPING_HEADER) {
      out.push('| Row | Legacy element | Proposed artifact | Module | Confidence |');
      continue;
    }

    if (inMapping && /^\|---/.test(line.trim())) {
      out.push('|---|---|---|---|---|');
      continue;
    }

    if (inMapping && /^\| R-\d+/.test(line)) {
      const cells = line.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());
      out.push(`| ${cells.slice(0, 5).map((c) => (c.length > 120 ? `${c.slice(0, 117)}...` : c)).join(' | ')} |`);
      continue;
    }

    out.push(line);
  }

  let request = out.join('\n');

  if (request.length > max) {
    // Still too long: the rows that fit, and where the others are.
    const rest = out.filter((l) => !/^\| R-\d+/.test(l)).reduce((sum, l) => sum + l.length + 1, 0);
    const budget = max - rest - 500;
    const kept = [];
    let size = 0;
    let left = 0;
    let noted = false;

    for (const line of out) {
      if (/^\| R-\d+/.test(line)) {
        if (size + line.length + 1 > budget) {
          left++;
          continue;
        }

        size += line.length + 1;
      } else if (left > 0 && !noted) {
        // After the last row that fits: where the others are.
        kept.push('', `> ${left} more rows are in the attached \`modernization-report.md\` only.`);
        noted = true;
      }

      kept.push(line);
    }

    request = kept.join('\n');
  }

  return { request, attachment: report };
}

function argument(args, name) {
  const at = args.indexOf(name);

  return at >= 0 ? args[at + 1] : undefined;
}

function main(args) {
  const [command, folder] = args;
  const state = resolve(folder ?? '.');
  const inventoryFile = join(state, 'inventory.json');
  const reportFile = join(state, 'report.md');

  if (!['draft', 'check', 'facts', 'split'].includes(command) || !existsSync(inventoryFile)) {
    console.error('Usage: node report.mjs draft|check|facts|split <state folder, with inventory.json> [--solution <name> --module <logic module> --agent <name> --model <name> --live <tables.json>]');
    process.exit(2);
  }

  const inventory = JSON.parse(readFileSync(inventoryFile, 'utf8'));

  if (command === 'facts') {
    const folder = join(state, 'facts');
    const names = existsSync(folder) ? readdirSync(folder).filter((name) => /^A-\d+\.json$/.test(name)).sort() : [];
    const areas = names.map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')));
    const problems = areas.flatMap((area) => checkFacts(area, inventory));

    if (problems.length) {
      console.log(problems.join('\n'));
      process.exit(1);
    }

    for (const { name, json } of bundle(areas)) {
      writeFileSync(join(state, name), json);
      console.log(`Written: ${name} (${areas.length} areas).`);
    }

    console.log(`${areas.reduce((sum, area) => sum + area.facts.length, 0)} facts, each cited.`);
    return;
  }

  if (command === 'draft') {
    const solution = argument(args, '--solution');
    const module = argument(args, '--module');

    if (!solution || !module) {
      console.error('draft needs --solution <name> and --module <the logic module the schema goes to>.');
      process.exit(2);
    }

    const liveFile = argument(args, '--live');
    // ListDataSourceTables' answer as it came, or a list of names: the tables, not the views.
    const listed = liveFile ? JSON.parse(readFileSync(liveFile, 'utf8')) : [];
    const live = (Array.isArray(listed) ? listed : listed.tables ?? []).filter((table) => !/view/i.test(table?.kind ?? ''));

    writeFileSync(reportFile, draft(inventory, { solution, module, agent: argument(args, '--agent'), model: argument(args, '--model'), live }));
    console.log(`Written: ${reportFile} (${new Set(inventory.tables.map((t) => t.name.toLowerCase())).size + live.length} tables).`);
    return;
  }

  const report = readFileSync(reportFile, 'utf8');

  if (command === 'check') {
    const facts = join(state, 'facts');
    const factIds = existsSync(facts)
      ? new Set(readdirSync(facts).filter((name) => /^A-\d+\.json$/.test(name))
        .flatMap((name) => JSON.parse(readFileSync(join(facts, name), 'utf8')).facts?.map((fact) => fact.id) ?? []))
      : null;
    const problems = check(report, inventory, factIds);
    console.log(problems.length ? problems.join('\n') : `The report is whole: ${tableRows(parts(report).get('Mapping') ?? '').length} rows.`);
    process.exit(problems.length ? 1 : 0);
  }

  const { request, attachment } = split(report);

  writeFileSync(join(state, 'request.md'), request);

  if (attachment) {
    writeFileSync(join(state, 'modernization-report.md'), attachment);
  }

  console.log(attachment
    ? `The report is ${report.length.toLocaleString('en')} characters: request.md holds its summary (${request.length.toLocaleString('en')}), modernization-report.md the whole, to attach.`
    : `request.md is the whole report (${request.length.toLocaleString('en')} characters).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
