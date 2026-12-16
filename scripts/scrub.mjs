// Takes the secrets out of what /logic-fabric:modernize sends to the Logic Fabric Server: the conversion report, the
// facts the readers cited and the notes. A connection string's password (its Password= part, or a URL's
// user:password@), cloud and service keys, private keys, JSON Web Tokens, a quoted literal assigned to a password or a
// secret, and a random-looking text beside a password, secret, key or token are replaced with «secret:n» - the same
// secret, the same n, across the files of one run. Citations (src/Orders.cs:12-30) and the rest of the text stay as
// they were. The Server reads what it is sent for the same patterns and refuses a text that still holds one
// (DocumentHoldsSecret), so these are the Server's patterns (Flowon.LogicFabric.Server.Changes, ChangeSecrets).
//
//   node scrub.mjs <file>...          rewrites each file scrubbed, and prints what it replaced (never a secret)
//   node scrub.mjs --check <file>...  rewrites nothing; fails, naming the file, line and kind, when one holds a secret
//
// Deterministic, no model, no network. It needs nothing but Node.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// The patterns that are a secret wherever they stand: the whole match is the secret.
const KNOWN = [
  ['an AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g],
  ['a Slack token', /\bxox[abposr]-[A-Za-z0-9-]{10,}/g],
  ['an API secret key', /\bsk-(?:live_|test_|proj-|ant-)?[A-Za-z0-9_-]{20,}/g],
  ['a JSON Web Token', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
  ['a storage account key', /AccountKey\s*=\s*[A-Za-z0-9+/=]{20,}/gi],
];

// A private key: the whole block, from its BEGIN line to its END line (or the header alone when the block is cut).
const PRIVATE_KEY = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----(?:[\s\S]*?-----END (?:[A-Z]+ )*PRIVATE KEY-----)?/g;

// The patterns whose named group "value" is the secret.
const CONNECTION_PASSWORD = /(?:^|[;'"\s])(?:password|pwd)\s*=\s*(?<value>[^;\s'"]{3,})/gi;
const URL_PASSWORD = /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:(?<value>[^/\s@]{3,})@/gi;
const QUOTED_PASSWORD = /(?<name>[\w.-]*(?:password|passwd|pwd|secret))["']?\s*(?:=>|:=|[:=])\s*[@$]?["'](?<value>[^"'\s]{4,})["']/gi;
const NAMED_VALUE = /[\w.-]*(?:secret|passw(?:or)?d|pwd|token|api[-_]?key|access[-_]?key|private[-_]?key|signing[-_]?key|account[-_]?key)["']?\s*(?:=>|:=|[:=])\s*["']?(?<value>[A-Za-z0-9+/=_.-]{20,})/gi;

/** The fewest characters of a random-looking text beside a secret's name. */
const RANDOM_MIN_LENGTH = 20;

/** A placeholder, not a secret: what was scrubbed, a name to fill in, a value of one repeated character. */
export function isPlaceholder(value) {
  return value.length === 0 || value.includes('secret:') || '«<{[$%*'.includes(value[0]) || new Set(value).size === 1;
}

/** At least 20 characters, letters and digits, spread as a random text's are (Shannon entropy at least 3.5 bits each). */
export function looksRandom(value) {
  if (value.length < RANDOM_MIN_LENGTH || !/\d/.test(value) || !/\p{L}/u.test(value) || /^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i.test(value)) {
    return false;
  }

  const counts = new Map();

  for (const c of value) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }

  let entropy = 0;

  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }

  return entropy >= 3.5;
}

/**
 * The secrets a text holds, in order: each with what it looks like, its line (from 1), and where it starts and ends
 * in the text. The same rules, in the same order, as the Server's check; overlapping finds keep the first.
 */
export function findSecrets(text) {
  const found = [];
  const add = (what, start, end) => {
    if (!found.some((f) => start < f.end && end > f.start)) {
      found.push({ what, start, end });
    }
  };

  for (const [what, pattern] of KNOWN) {
    for (const match of text.matchAll(pattern)) {
      add(what, match.index, match.index + match[0].length);
    }
  }

  for (const match of text.matchAll(PRIVATE_KEY)) {
    add('a private key', match.index, match.index + match[0].length);
  }

  // Line by line, as the Server reads them: a connection string has its parts after ';'.
  let offset = 0;

  for (const line of text.split('\n')) {
    const value = (match, what) => {
      const v = match.groups.value;

      if (!isPlaceholder(v)) {
        const start = offset + match.index + match[0].lastIndexOf(v);
        add(what, start, start + v.length);
      }
    };

    if (line.includes(';')) {
      for (const match of line.matchAll(CONNECTION_PASSWORD)) value(match, 'a connection string\'s password');
    }

    for (const match of line.matchAll(URL_PASSWORD)) value(match, 'a connection string\'s password');

    for (const match of line.matchAll(QUOTED_PASSWORD)) value(match, /secret$/i.test(match.groups.name) ? 'a secret' : 'a password');

    for (const match of line.matchAll(NAMED_VALUE)) {
      if (looksRandom(match.groups.value)) value(match, 'a secret');
    }

    offset += line.length + 1;
  }

  return found
    .sort((a, b) => a.start - b.start)
    .map((f) => ({ ...f, line: text.slice(0, f.start).split('\n').length }));
}

/**
 * A text with its secrets replaced by «secret:n». `known` maps a secret to its number across the files of a run: the
 * same secret keeps its number, a new one takes the next. Answers the text and what it replaced (kinds and lines,
 * never a secret).
 */
export function scrub(text, known = new Map()) {
  const found = findSecrets(text);
  let result = '';
  let at = 0;

  for (const f of found) {
    const secret = text.slice(f.start, f.end);

    if (!known.has(secret)) {
      known.set(secret, known.size + 1);
    }

    result += text.slice(at, f.start) + `«secret:${known.get(secret)}»`;
    at = f.end;
  }

  return { text: result + text.slice(at), replaced: found.map((f) => ({ what: f.what, line: f.line, n: known.get(text.slice(f.start, f.end)) })) };
}

function main(args) {
  const check = args.includes('--check');
  const files = args.filter((a) => a !== '--check');

  if (files.length === 0) {
    console.error('Usage: node scrub.mjs [--check] <file>...');
    process.exit(2);
  }

  const known = new Map();
  const report = [];
  let holding = 0;

  for (const file of files) {
    const text = readFileSync(file, 'utf8');

    if (check) {
      for (const f of findSecrets(text)) {
        report.push(`${file}:${f.line}: ${f.what}`);
        holding++;
      }

      continue;
    }

    const scrubbed = scrub(text, known);

    if (scrubbed.replaced.length) {
      writeFileSync(file, scrubbed.text);
    }

    report.push(`${file}: ${scrubbed.replaced.length ? scrubbed.replaced.map((r) => `line ${r.line} ${r.what} → «secret:${r.n}»`).join('; ') : 'nothing secret'}`);
  }

  if (check) {
    console.log(holding ? report.join('\n') : `Nothing secret in ${files.length} file(s).`);
    process.exit(holding ? 1 : 0);
  }

  console.log(`${report.join('\n')}\nSecrets replaced: ${known.size} distinct.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
