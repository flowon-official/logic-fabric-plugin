// Scores a modernization's reading of an evaluation sample against the rows a person wrote for it (G-22 §6): the
// tables the inventory found, and the rules the readers' facts found and cited at the right lines.
//
//   node tests/evals/modernization/score.mjs <petclinic|eshop|northwind> <the sample's .logic-fabric/modernization>
//
// A rule is found when a fact cites its file at lines that overlap the rule's and span no more than three times as
// many lines and ten more: a fact citing a whole file finds nothing.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** A citation as { path, from, to }; a citation of no lines is the whole file. */
export function range(cite) {
  const match = cite.match(/^(.*?):(\d+)(?:-(\d+))?$/);

  return match ? { path: match[1], from: Number(match[2]), to: Number(match[3] ?? match[2]) } : { path: cite, from: 1, to: Infinity };
}

/** Whether a fact's citation finds a rule's. */
export function finds(factCite, ruleCite) {
  const fact = range(factCite);
  const rule = range(ruleCite);
  const span = rule.to - rule.from + 1;

  return fact.path === rule.path && fact.from <= rule.to && fact.to >= rule.from && fact.to - fact.from + 1 <= span * 3 + 10;
}

/** The score of a reading: { tables, rules, found, missed, facts, unclear }. */
export function score(expected, inventory, areas) {
  const facts = areas.flatMap((area) => area.facts ?? []);
  const tables = new Set(inventory.tables.map((t) => t.name.toLowerCase()));
  const found = [];
  const missed = [];

  for (const rule of expected.rules) {
    const by = facts.filter((fact) => (fact.cite ?? []).some((cite) => finds(cite, rule.cite))).map((fact) => fact.id);

    (by.length ? found : missed).push({ ...rule, by });
  }

  return {
    tables: { expected: expected.tables.length, found: expected.tables.filter((t) => tables.has(t.toLowerCase())).length },
    rules: expected.rules.length,
    found,
    missed,
    facts: facts.length,
    unclear: facts.filter((fact) => fact.kind === 'unclear').length,
  };
}

function main([name, state]) {
  const here = dirname(fileURLToPath(import.meta.url));
  const expected = JSON.parse(readFileSync(join(here, `${name}.expected.json`), 'utf8'));
  const inventory = JSON.parse(readFileSync(join(resolve(state), 'inventory.json'), 'utf8'));
  const folder = join(resolve(state), 'facts');
  const areas = existsSync(folder) ? readdirSync(folder).filter((f) => /^A-\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8'))) : [];
  const result = score(expected, inventory, areas);
  const share = result.rules ? Math.round((100 * result.found.length) / result.rules) : 100;

  console.log(`${name}: tables ${result.tables.found}/${result.tables.expected}; rules found and cited ${result.found.length}/${result.rules} (${share}%); facts ${result.facts}, unclear ${result.unclear}.`);

  for (const rule of result.missed) {
    console.log(`  missed ${rule.id} ${rule.kind}: ${rule.what} (${rule.cite})`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
