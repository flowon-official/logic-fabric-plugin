// The inventory of a legacy application's folder, for /logic-fabric:modernize: every file with its language, size,
// lines and an outline - classes, methods, procedures, screen handlers, each with its line range -, what was skipped
// and why (.gitignore, binary, generated, vendored, too large), the tables its DDL scripts create, the screenshots in
// it, the areas the readers take one at a time, and an estimate of the reading. No model reads anything here.
//
//   node inventory.mjs <folder> [--areas <glob,glob>] [--screens <folder>] [--state <folder>] [--json]
//
// It only reads: it runs nothing from the folder, loads none of it, and sends nothing anywhere. It writes
// <state>/inventory.json (default <folder>/.logic-fabric/modernization/, git-ignored by a .gitignore of its own) and
// prints a summary in Markdown (the JSON with --json). It needs nothing but Node.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Lines of source above which the developer is asked to pick folders (G-22 D9). */
export const NARROW_ABOVE = 300_000;

/** A text file larger than this is skipped: no reader takes it whole. */
export const MAX_TEXT_BYTES = 2 * 1024 * 1024;

/** The most source lines an area holds: what one reader reads in one go. */
export const AREA_LINES = 6_000;

/** Pictures at least this wide and tall are screens; smaller ones are icons and logos. */
const SCREEN_MIN = { width: 400, height: 250 };

/** A path that says it holds screenshots: screens/, screenshots/, Screen Captures/, orders-screen.png. */
const SCREEN_NAMES = /screen|capture|mock-?up|wireframe/i;

/** Where the working state is kept, under the folder (D13). */
export const STATE_FOLDER = join('.logic-fabric', 'modernization');

const LANGUAGES = {
  '.cs': 'C#', '.vb': 'VB.NET', '.java': 'Java', '.sql': 'SQL', '.pks': 'SQL', '.pkb': 'SQL', '.prc': 'SQL', '.fnc': 'SQL', '.trg': 'SQL',
  '.aspx': 'ASP.NET page', '.ascx': 'ASP.NET page', '.master': 'ASP.NET page', '.cshtml': 'Razor view', '.vbhtml': 'Razor view',
  '.jsp': 'JSP', '.jspx': 'JSP', '.jspf': 'JSP', '.xhtml': 'JSF view', '.html': 'HTML', '.htm': 'HTML',
  '.js': 'JavaScript', '.ts': 'TypeScript', '.css': 'CSS',
  '.config': 'configuration', '.properties': 'configuration', '.xml': 'XML', '.json': 'JSON', '.yml': 'YAML', '.yaml': 'YAML',
  '.rdl': 'report', '.rpt': 'report',
};

/** The languages whose code a reader reads for rules; the others are listed, and read when an area needs them. */
export const CODE = new Set(['C#', 'VB.NET', 'Java', 'SQL']);

const PICTURES = new Set(['.png', '.jpg', '.jpeg']);

const BINARY = new Set(['.dll', '.exe', '.pdb', '.so', '.dylib', '.class', '.jar', '.war', '.ear', '.zip', '.gz', '.7z', '.rar', '.tar',
  '.gif', '.ico', '.bmp', '.webp', '.svgz', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.mdf', '.ldf', '.bak', '.db', '.sqlite',
  '.woff', '.woff2', '.ttf', '.eot', '.otf', '.mp3', '.mp4', '.avi', '.mov', '.nupkg', '.snk', '.pfx', '.p12', '.keystore', '.jks']);

const VENDORED = new Set(['node_modules', 'bower_components', 'vendor', 'third_party', 'third-party', 'thirdparty', 'packages', 'jspm_packages']);

const BUILT = new Set(['bin', 'obj', 'target', 'build', 'dist', 'out', '.vs', '.idea', '.vscode', '.gradle', '.mvn', '.settings', 'TestResults']);

// ---------------------------------------------------------------------------------------------------------------
// .gitignore

/** One .gitignore's rules, as tests of a path relative to the folder the file is in. */
export function parseGitignore(text, base = '') {
  const rules = [];

  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/(?<!\\)\s+$/, '');

    if (!line || line.startsWith('#')) {
      continue;
    }

    const negate = line.startsWith('!');

    if (negate) {
      line = line.slice(1);
    }

    line = line.replace(/^\\([#!])/, '$1');

    const directory = line.endsWith('/');

    if (directory) {
      line = line.slice(0, -1);
    }

    // A pattern with a slash before its end is anchored to the .gitignore's folder; one without matches at any depth.
    const anchored = line.includes('/');

    if (line.startsWith('/')) {
      line = line.slice(1);
    }

    rules.push({ base, negate, directory, regex: globRegex(line, anchored) });
  }

  return rules;
}

/** A gitignore glob as a regular expression over a path with forward slashes. */
export function globRegex(glob, anchored = true) {
  let source = '';

  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];

    if (c === '*' && glob[i + 1] === '*') {
      // "**/" any folders, "/**" anything below, "**" anything.
      if (glob[i + 2] === '/') {
        source += '(?:.*/)?';
        i += 2;
      } else {
        source += '.*';
        i += 1;
      }
    } else if (c === '*') {
      source += '[^/]*';
    } else if (c === '?') {
      source += '[^/]';
    } else if (c === '[') {
      const close = glob.indexOf(']', i + 1);

      if (close > i) {
        source += `[${glob.slice(i + 1, close).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
        i = close;
      } else {
        source += '\\[';
      }
    } else if (c === '\\' && i + 1 < glob.length) {
      source += glob[++i].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    } else {
      source += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    }
  }

  return new RegExp(`^${anchored ? '' : '(?:.*/)?'}${source}(?:/.*)?$`);
}

/** Whether a path (relative to the root, forward slashes) is ignored by the rules in force, the last match deciding. */
export function ignored(rules, path, isDirectory) {
  let result = false;

  for (const rule of rules) {
    if (rule.base && !path.startsWith(`${rule.base}/`)) {
      continue;
    }

    const local = rule.base ? path.slice(rule.base.length + 1) : path;

    if (rule.directory && !isDirectory && !rule.regex.test(dirname(local).replace(/\\/g, '/'))) {
      // A folder's rule matches a file only through the file's folder.
      continue;
    }

    if (rule.regex.test(local)) {
      result = !rule.negate;
    }
  }

  return result;
}

// ---------------------------------------------------------------------------------------------------------------
// Languages and files

export function languageOf(path) {
  return LANGUAGES[extname(path).toLowerCase()] ?? null;
}

/** Why a file isn't read, from its path alone; null when nothing in its path says so. */
export function skipByPath(path) {
  const parts = path.split('/');
  const name = parts[parts.length - 1];
  const lower = name.toLowerCase();

  if (parts.slice(0, -1).some((part) => VENDORED.has(part.toLowerCase())) || /(^|\/)wwwroot\/lib\//i.test(path) || /(^|\/)Scripts\/(jquery|bootstrap|modernizr|respond)/i.test(path)) {
    return 'vendored';
  }

  if (parts.slice(0, -1).some((part) => BUILT.has(part))) {
    return 'generated';
  }

  if (/\.(designer|g|g\.i|generated|AssemblyAttributes)\.(cs|vb)$/i.test(name) || /^(AssemblyInfo|Reference|TemporaryGeneratedFile_.*)\.(cs|vb)$/i.test(name)
    || /\.min\.(js|css)$/i.test(lower) || /\.(map|lock)$/i.test(lower) || /^(package-lock|yarn\.lock|pnpm-lock)/i.test(lower)) {
    return 'generated';
  }

  if (BINARY.has(extname(lower))) {
    return 'binary';
  }

  return null;
}

/** Why a text is skipped once read: binary bytes, or a generator's header. */
export function skipByContent(bytes, text) {
  if (bytes.subarray(0, 8000).includes(0)) {
    return 'binary';
  }

  if (/<auto-generated|\/\/ Code generated .* DO NOT EDIT|This code was generated by a tool|@generated\b/i.test(text.slice(0, 2000))) {
    return 'generated';
  }

  return null;
}

export function countLines(text) {
  if (text.length === 0) {
    return 0;
  }

  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

/** The SQL dialect a script is written in, by what only that dialect writes; null when nothing tells. */
export function sqlDialect(text) {
  const score = {
    'T-SQL': /^\s*GO\s*$/im.test(text) * 3 + /\bNVARCHAR\b|\bIDENTITY\s*\(|\bCREATE\s+PROC(EDURE)?\b[\s\S]{0,200}\bAS\b|@@ROWCOUNT|\bRAISERROR\b|\[dbo\]|\bdbo\./i.test(text) * 2 + /@\w+/.test(text),
    'PL/SQL': /\bCREATE\s+OR\s+REPLACE\s+(PACKAGE|TRIGGER|PROCEDURE|FUNCTION)\b/i.test(text) + /\bVARCHAR2\b|\bNUMBER\s*\(|\bSYSDATE\b|\bNVL\s*\(|\bDBMS_\w+|\bRAISE_APPLICATION_ERROR\b|%TYPE\b|%ROWTYPE\b/i.test(text) * 3 + /^\s*\/\s*$/m.test(text),
    'PL/pgSQL': /\bLANGUAGE\s+'?plpgsql'?/i.test(text) * 3 + /\$\$|\$[a-z_]*\$/i.test(text) + /\bSERIAL\b|\bRETURNS\s+TRIGGER\b|::\w+/i.test(text),
    MySQL: /^\s*DELIMITER\b/im.test(text) * 3 + /\bAUTO_INCREMENT\b|\bENGINE\s*=|`\w+`|\bUNSIGNED\b/i.test(text) * 2,
  };
  const [best, points] = Object.entries(score).sort((a, b) => b[1] - a[1])[0];

  return points > 0 ? best : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Outlines

const CONTROL = new Set(['if', 'for', 'foreach', 'while', 'switch', 'catch', 'using', 'lock', 'fixed', 'else', 'do', 'try', 'finally',
  'synchronized', 'return', 'new', 'checked', 'unchecked', 'unsafe', 'get', 'set', 'init', 'add', 'remove', 'when', 'select', 'where', 'from']);

/**
 * The outline of C# or Java code: its types and their members, each with the lines it spans. Braces are matched
 * outside comments, strings and characters; a block's kind is read from the text before its "{".
 */
export function outlineBraces(text, language) {
  const items = [];
  const stack = [];
  let header = '';
  let headerLine = 1;
  let line = 1;
  let annotations = [];

  const take = (open) => {
    const clean = header.replace(/\s+/g, ' ').trim();
    const kind = declaration(clean, language, stack);
    stack.push({ ...kind, start: kind ? headerLine : open, annotations });
    header = '';
    annotations = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (c === '\n') {
      line++;
      header += ' ';
      attribute();
      continue;
    }

    if (c === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      i--;
      continue;
    }

    if (c === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      for (let k = i; k < stop; k++) if (text[k] === '\n') line++;
      i = stop - 1;
      continue;
    }

    if (c === '"' || c === '\'' || (c === '@' && next === '"') || (c === '$' && (next === '"' || (next === '@' && text[i + 2] === '"')))) {
      // A string or a character: verbatim (@"..." with "" inside), raw ("""..."""), or regular with escapes.
      let k = i;
      while (text[k] === '@' || text[k] === '$') k++;
      const verbatim = text.slice(i, k).includes('@');
      const quote = text[k];

      if (quote === '"' && text.startsWith('"""', k)) {
        const end = text.indexOf('"""', k + 3);
        const stop = end < 0 ? text.length : end + 3;
        for (let m = k; m < stop; m++) if (text[m] === '\n') line++;
        i = stop - 1;
        header += '""';
        continue;
      }

      k++;
      while (k < text.length) {
        if (text[k] === '\n') {
          if (!verbatim) break;
          line++;
        }
        if (!verbatim && text[k] === '\\') { k += 2; continue; }
        if (text[k] === quote) {
          if (verbatim && text[k + 1] === quote) { k += 2; continue; }
          break;
        }
        k++;
      }
      i = k;
      header += '""';
      continue;
    }

    if (c === '{') {
      take(line);
      continue;
    }

    if (c === '}') {
      const open = stack.pop();

      if (open?.kind) {
        items.push({ kind: open.kind, name: open.name, start: open.start, end: line, ...(open.parent ? { parent: open.parent } : {}) });
      }

      header = '';
      continue;
    }

    if (c === ';') {
      header = '';
      annotations = [];
      continue;
    }

    if (header.trim() === '' && !/\s/.test(c)) {
      headerLine = line;
    }

    header += c;
    attribute();
  }

  return items.sort((a, b) => a.start - b.start || b.end - a.end);

  // An attribute or annotation on a line of its own before a declaration is kept apart: it says what a method is for.
  function attribute() {
    const found = header.match(/^\s*(\[[^\]]*\]|@\w+(?:\([^)]*\))?)\s$/);

    if (found) {
      annotations.push(found[1]);
      header = '';
    }
  }

  function declaration(clean, lang, open) {
    const owner = [...open].reverse().find((o) => o.kind && /^(class|interface|enum|record|struct)$/.test(o.kind));
    const inMember = open.some((o) => o.kind && !/^(class|interface|enum|record|struct|namespace)$/.test(o.kind));
    const stripped = clean.replace(/\[[^\]]*\]\s*/g, '').replace(/@\w+(\([^)]*\))?\s*/g, '');

    const type = stripped.match(/\b(class|interface|enum|record|struct)\s+([A-Za-z_]\w*)/);
    if (type && !/\bnew\b/.test(stripped.slice(0, type.index))) {
      return { kind: type[1], name: type[2], ...(owner ? { parent: owner.name } : {}) };
    }

    const ns = stripped.match(/^namespace\s+([\w.]+)/);
    if (ns) {
      return { kind: 'namespace', name: ns[1] };
    }

    if (inMember || !owner) {
      return null;
    }

    const method = stripped.match(/([A-Za-z_]\w*)\s*(<[^()]*>)?\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:throws\s+[\w.,\s]+)?(?::\s*(?:base|this)\s*\([^)]*\))?\s*(?:where\s+.+)?$/);
    if (method && !CONTROL.has(method[1]) && !/=>|=\s*$|\bnew\s+\w+\s*\(/.test(stripped)) {
      const parameters = method[3];
      const notes = [...annotations, clean].join(' ');
      const handler = /\bobject\s+sender\b.*EventArgs\b/.test(parameters)
        || /^(On[A-Z]\w*|Page_\w+|\w+_(Click|Load|Init|PreRender|SelectedIndexChanged|TextChanged|CheckedChanged|RowCommand|Command|ServerValidate))$/.test(method[1])
        || /@(Get|Post|Put|Delete|Patch|Request)Mapping\b|\[(HttpGet|HttpPost|HttpPut|HttpDelete|Route|WebMethod)\b/.test(notes)
        || (lang === 'Java' && /^(doGet|doPost|doPut|doDelete|service)$/.test(method[1]) && /HttpServletRequest/.test(parameters))
        || (lang === 'Java' && method[1] === 'execute' && /ActionMapping|ActionForm/.test(parameters))
        || (/Controller$/.test(owner.name) && /\b(ActionResult|IActionResult|ViewResult|JsonResult|RedirectResult|ModelAndView|String)\b/.test(stripped.slice(0, method.index)));

      return { kind: handler ? 'handler' : 'method', name: method[1], parent: owner.name };
    }

    return null;
  }
}

/** The outline of VB.NET code: Class/Module/Structure/Interface and Sub/Function/Property blocks up to their End line. */
export function outlineVb(text) {
  const items = [];
  const stack = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = raw.replace(/'.*$/, '').trim();
    const n = index + 1;
    const end = line.match(/^End\s+(Class|Module|Structure|Interface|Sub|Function|Property|Enum|Namespace)\b/i);

    if (end) {
      const at = stack.map((s) => s.block.toLowerCase()).lastIndexOf(end[1].toLowerCase());

      if (at >= 0) {
        const [open] = stack.splice(at);
        items.push({ kind: open.kind, name: open.name, start: open.start, end: n, ...(open.parent ? { parent: open.parent } : {}) });
      }

      return;
    }

    const type = line.match(/^(?:(?:Public|Private|Friend|Protected|Partial|MustInherit|NotInheritable|Shadows)\s+)*(Class|Module|Structure|Interface|Enum|Namespace)\s+([A-Za-z_][\w.]*)/i);

    if (type) {
      const owner = [...stack].reverse().find((s) => s.kind !== 'namespace');
      stack.push({ block: type[1], kind: type[1].toLowerCase(), name: type[2], start: n, ...(owner ? { parent: owner.name } : {}) });
      return;
    }

    const member = line.match(/^(?:(?:Public|Private|Friend|Protected|Overrides|Overridable|Overloads|Shared|Static|Async|Shadows|ReadOnly|WriteOnly|Default|Iterator|Partial)\s+)*(Sub|Function|Property)\s+([A-Za-z_]\w*)/i);

    if (member && !/\b(Declare|MustOverride)\b/i.test(line) && !(member[1].toLowerCase() === 'property' && !/\b(ReadOnly|WriteOnly)\b|\bAs\b.*$/i.test(line) && lines.slice(index + 1, index + 3).every((l) => !/^\s*Get\b/i.test(l)))) {
      const owner = [...stack].reverse().find((s) => s.kind !== 'namespace');
      const handler = /\bHandles\s+[\w.]+/i.test(line) || /\(\s*(ByVal\s+)?sender\s+As\s+Object\s*,.*EventArgs\s*\)/i.test(line);
      stack.push({ block: member[1], kind: handler ? 'handler' : member[1].toLowerCase() === 'property' ? 'property' : 'method', name: member[2], start: n, ...(owner ? { parent: owner.name } : {}) });
    }
  });

  return items.sort((a, b) => a.start - b.start || b.end - a.end);
}

const SQL_OBJECT = /^\s*(?:CREATE|ALTER)\s+(?:OR\s+(?:REPLACE|ALTER)\s+)?(?:DEFINER\s*=\s*\S+\s+)?(?:EDITIONABLE\s+|NONEDITIONABLE\s+)?(?:(?:GLOBAL\s+)?TEMPORARY\s+)?(PROCEDURE|PROC|FUNCTION|TRIGGER|VIEW|TABLE|PACKAGE\s+BODY|PACKAGE|TYPE\s+BODY|TYPE|SEQUENCE|INDEX|UNIQUE\s+INDEX|EVENT)\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\.)?(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))/i;

/**
 * The outline of a SQL script: each object it creates or alters (procedure, function, trigger, view, table, package...)
 * from its CREATE line to the line before the next object, less the blank lines, batch separators (GO, /) and
 * DELIMITER lines in between.
 */
export function outlineSql(text) {
  const lines = text.split(/\r?\n/);
  const starts = [];

  lines.forEach((line, index) => {
    const match = line.match(SQL_OBJECT);

    if (match && !/^\s*ALTER\s+TABLE\b/i.test(line)) {
      const kind = match[1].toLowerCase().replace(/\s+/g, ' ').replace(/^proc$/, 'procedure').replace(/^unique index$/, 'index');
      starts.push({ kind, name: unquote(match[2]), start: index + 1 });
    }
  });

  return starts.map((item, k) => {
    let end = (k + 1 < starts.length ? starts[k + 1].start : lines.length + 1) - 1;

    // A batch separator ends the object: T-SQL's GO, SQL*Plus's "/". What follows it (data, settings) isn't its.
    for (let n = item.start; n < end; n++) {
      if (/^\s*(GO|\/)\s*$/i.test(lines[n])) {
        end = n;
        break;
      }
    }

    while (end > item.start && /^\s*(GO|\/|DELIMITER\s+\S+|--.*|\$\$\s*;?|)\s*$/i.test(lines[end - 1])) {
      end--;
    }

    // Only a table's own statement: a create table ends at its closing ");".
    if (item.kind === 'table' || item.kind === 'index' || item.kind === 'sequence' || item.kind === 'view') {
      for (let n = item.start; n <= end; n++) {
        if (/;\s*(--.*)?$/.test(lines[n - 1]) || (n > item.start && /^\s*GO\s*$/i.test(lines[n]))) {
          end = n;
          break;
        }
      }
    }

    return { ...item, end };
  });
}

function unquote(name) {
  return name.replace(/[`"[\]]/g, '');
}

/** A file's outline for its language; none for a language that has none. */
export function outline(text, language) {
  switch (language) {
    case 'C#':
    case 'Java':
      return outlineBraces(text, language);
    case 'VB.NET':
      return outlineVb(text);
    case 'SQL':
      return outlineSql(text);
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Tables in DDL scripts

/** The tables a SQL script creates, with their columns, keys and foreign keys (those it adds later with ALTER TABLE too). */
export function tablesFromDdl(text, file = '') {
  const tables = [];
  const clean = stripSqlComments(text);
  const create = /\bCREATE\s+(?:(?:GLOBAL\s+)?TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\.)*(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))\s*\(/gi;
  let match;

  while ((match = create.exec(clean))) {
    const open = match.index + match[0].length - 1;
    const close = matching(clean, open);

    if (close < 0) {
      continue;
    }

    const full = unquote(match[1]).split('.');
    const table = {
      name: full[full.length - 1],
      ...(full.length > 1 ? { schema: full[full.length - 2] } : {}),
      file,
      lines: [lineAt(clean, match.index), lineAt(clean, close)],
      columns: [],
      primaryKey: [],
      foreignKeys: [],
      unique: [],
      checks: [],
    };

    for (const part of splitTopLevel(clean.slice(open + 1, close))) {
      readTablePart(table, part.trim());
    }

    tables.push(table);
    create.lastIndex = close;
  }

  const alter = /\bALTER\s+TABLE\s+(?:ONLY\s+)?((?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\.)*(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))\s+(?:WITH\s+(?:NO)?CHECK\s+)?ADD\s+([\s\S]*?)(?:;|\n\s*GO\b|$)/gi;

  while ((match = alter.exec(clean))) {
    const name = unquote(match[1]).split('.').pop();
    const table = tables.find((t) => t.name.toLowerCase() === name.toLowerCase());

    if (table) {
      readTablePart(table, match[2].trim());
    }
  }

  return tables;
}

function readTablePart(table, part) {
  const constraint = part.replace(/^CONSTRAINT\s+(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\s*/i, '');
  const pk = constraint.match(/^PRIMARY\s+KEY\s*(?:CLUSTERED|NONCLUSTERED)?\s*\(([^)]*)\)/i);
  const fk = constraint.match(/^FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+((?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\.)*(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))\s*(?:\(([^)]*)\))?/i);
  const unique = constraint.match(/^UNIQUE\s*(?:KEY|INDEX)?\s*(?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\s*)?\(([^)]*)\)/i);
  const check = constraint.match(/^CHECK\s*\(([\s\S]*)\)\s*$/i);

  if (pk) {
    table.primaryKey = columnsOf(pk[1]);
  } else if (fk) {
    table.foreignKeys.push({ columns: columnsOf(fk[1]), references: { table: unquote(fk[2]).split('.').pop(), columns: fk[3] ? columnsOf(fk[3]) : [] } });
  } else if (unique) {
    table.unique.push(columnsOf(unique[1]));
  } else if (check) {
    table.checks.push(check[1].replace(/\s+/g, ' ').trim());
  } else if (/^(KEY|INDEX|FULLTEXT|SPATIAL|PERIOD|CONSTRAINT|EXCLUDE|LIKE)\b/i.test(part)) {
    // An index, or what isn't a column: not part of the table's shape.
  } else {
    const column = part.match(/^((?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))\s+((?:"[\w$]+"|\[[\w$ ]+\]|[\w$]+)(?:\s+(?:VARYING|PRECISION|ZONE|WITHOUT|WITH|TIME|UNSIGNED))*(?:\s*\([^)]*\))?)([\s\S]*)$/i);

    if (column) {
      const rest = column[3];
      const name = unquote(column[1]);

      table.columns.push({ name, type: column[2].replace(/["[\]]/g, '').replace(/\s+/g, ' '), nullable: !/\bNOT\s+NULL\b|\bPRIMARY\s+KEY\b/i.test(rest) });

      if (/\bPRIMARY\s+KEY\b/i.test(rest)) {
        table.primaryKey = [name];
      }

      const references = rest.match(/\bREFERENCES\s+((?:(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+)\.)*(?:"[^"\n]+"|\[[^\]\n]+\]|`[^`\n]+`|[\w$#]+))\s*(?:\(([^)]*)\))?/i);

      if (references) {
        table.foreignKeys.push({ columns: [name], references: { table: unquote(references[1]).split('.').pop(), columns: references[2] ? columnsOf(references[2]) : [] } });
      }

      const inlineCheck = rest.match(/\bCHECK\s*\(([\s\S]*)\)/i);

      if (inlineCheck) {
        table.checks.push(inlineCheck[1].replace(/\s+/g, ' ').trim());
      }
    }
  }
}

function columnsOf(list) {
  return list.split(',').map((c) => unquote(c.trim().replace(/\s+(ASC|DESC)$/i, ''))).filter(Boolean);
}

/** The text without its comments, each comment's characters kept as spaces and its line breaks kept, so positions still count lines. */
export function stripSqlComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, (comment) => ' '.repeat(comment.length));
}

function matching(text, open) {
  let depth = 0;

  for (let i = open; i < text.length; i++) {
    const c = text[i];

    if (c === '\'') {
      i = text.indexOf('\'', i + 1);
      if (i < 0) return -1;
    } else if (c === '(') {
      depth++;
    } else if (c === ')' && --depth === 0) {
      return i;
    }
  }

  return -1;
}

function splitTopLevel(body) {
  const parts = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < body.length; i++) {
    const c = body[i];

    if (c === '\'') {
      const end = body.indexOf('\'', i + 1);
      current += body.slice(i, end < 0 ? body.length : end + 1);
      i = end < 0 ? body.length : end;
      continue;
    }

    if (c === '(') depth++;
    if (c === ')') depth--;

    if (c === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += c;
    }
  }

  if (current.trim()) {
    parts.push(current);
  }

  return parts;
}

function lineAt(text, index) {
  let line = 1;

  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }

  return line;
}

// ---------------------------------------------------------------------------------------------------------------
// Pictures

/** A PNG's or JPEG's width and height, read from its header; null when it isn't one. */
export function pictureSize(bytes) {
  if (bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;

    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }

      const marker = bytes[i + 1];
      const length = bytes.readUInt16BE(i + 2);

      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
      }

      i += 2 + length;
    }
  }

  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// The folder

/** The commit a git repository's folder is at, read from its .git files (git isn't run); null when it isn't one. */
export function gitCommit(folder) {
  let gitDir = join(folder, '.git');

  if (!existsSync(gitDir)) {
    return null;
  }

  if (statSync(gitDir).isFile()) {
    const pointer = readFileSync(gitDir, 'utf8').match(/^gitdir:\s*(.+)$/m);
    if (!pointer) return null;
    gitDir = resolve(folder, pointer[1].trim());
  }

  const head = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim();
  const ref = head.match(/^ref:\s*(.+)$/)?.[1];

  if (!ref) {
    return /^[0-9a-f]{40}$/.test(head) ? head : null;
  }

  const common = existsSync(join(gitDir, 'commondir')) ? resolve(gitDir, readFileSync(join(gitDir, 'commondir'), 'utf8').trim()) : gitDir;

  for (const dir of [gitDir, common]) {
    if (existsSync(join(dir, ref))) {
      return readFileSync(join(dir, ref), 'utf8').trim();
    }

    if (existsSync(join(dir, 'packed-refs'))) {
      const packed = readFileSync(join(dir, 'packed-refs'), 'utf8').split('\n').find((l) => l.endsWith(` ${ref}`));
      if (packed) return packed.split(' ')[0];
    }
  }

  return null;
}

/**
 * The inventory of a folder (see the top of the file). `areas`: globs of the paths to read (relative, forward
 * slashes), the rest skipped as outside them; `screens`: a folder whose pictures are the screens (else the pictures
 * of a screen's size anywhere in the folder).
 */
export function inventory(folder, { areas = [], screens = null, now = new Date() } = {}) {
  const root = resolve(folder);
  const wanted = areas.map((glob) => globRegex(glob.replace(/^\.?\//, ''), true));
  const screensRoot = screens ? resolve(root, screens) : null;
  const result = {
    source: { folder: root, commit: gitCommit(root), date: now.toISOString().slice(0, 10), ...(areas.length ? { areas } : {}) },
    files: [],
    skipped: [],
    tables: [],
    screens: [],
  };

  walk(root, '', []);

  if (screensRoot && !screensRoot.startsWith(root + sep) && screensRoot !== root) {
    walkScreens(screensRoot);
  }

  result.files.sort((a, b) => a.path.localeCompare(b.path));
  result.skipped.sort((a, b) => a.path.localeCompare(b.path));
  result.screens.sort((a, b) => a.path.localeCompare(b.path));
  result.totals = totals(result);
  result.areas = areasOf(result.files);
  result.estimate = estimate(result);

  return result;

  function walk(absolute, path, inherited) {
    let rules = inherited;
    const gitignore = join(absolute, '.gitignore');

    if (existsSync(gitignore)) {
      rules = [...inherited, ...parseGitignore(readFileSync(gitignore, 'utf8'), path)];
    }

    for (const entry of readdirSync(absolute, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const child = path ? `${path}/${entry.name}` : entry.name;
      const full = join(absolute, entry.name);

      if (entry.isSymbolicLink()) {
        result.skipped.push({ path: child, reason: 'link' });
        continue;
      }

      if (entry.isDirectory()) {
        if (entry.name === '.git' || child === STATE_FOLDER.replace(/\\/g, '/') || entry.name === '.logic-fabric') {
          continue;
        }

        if (ignored(rules, child, true)) {
          result.skipped.push({ path: `${child}/`, reason: 'ignored' });
          continue;
        }

        walk(full, child, rules);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      if (entry.name === '.gitignore' || entry.name === '.gitattributes') {
        continue;
      }

      if (ignored(rules, child, false)) {
        result.skipped.push({ path: child, reason: 'ignored' });
        continue;
      }

      file(full, child);
    }
  }

  function file(full, path) {
    const extension = extname(path).toLowerCase();
    const bytes = statSync(full).size;

    const byPath = skipByPath(path);
    const outside = wanted.length > 0 && !wanted.some((glob) => glob.test(path));

    if (PICTURES.has(extension) && !(byPath && byPath !== 'binary') && !(outside && !screensRoot)) {
      picture(full, path, bytes, screensRoot ? full.startsWith(screensRoot + sep) : null);
      return;
    }

    if (byPath) {
      result.skipped.push({ path, reason: byPath });
      return;
    }

    if (outside) {
      result.skipped.push({ path, reason: 'outside --areas' });
      return;
    }

    if (bytes > MAX_TEXT_BYTES) {
      result.skipped.push({ path, reason: 'too large', bytes });
      return;
    }

    const content = readFileSync(full);
    const text = content.toString('utf8').replace(/^﻿/, '');
    const byContent = skipByContent(content, text);

    if (byContent) {
      result.skipped.push({ path, reason: byContent });
      return;
    }

    const language = languageOf(path);

    if (!language) {
      result.skipped.push({ path, reason: 'not code', bytes });
      return;
    }

    const entry = { path, language, bytes, lines: countLines(text) };

    if (language === 'SQL') {
      const dialect = sqlDialect(text);
      if (dialect) entry.dialect = dialect;
    }

    const items = outline(text, language);

    if (items.length) {
      entry.outline = items;
    }

    result.files.push(entry);

    if (language === 'SQL') {
      result.tables.push(...tablesFromDdl(text, path));
    }
  }

  function picture(full, path, bytes, inScreens) {
    const size = pictureSize(readFileSync(full).subarray(0, 64 * 1024));

    // Without --screens, a screenshot is a picture of a screen's size in a folder, or with a name, that says so: an
    // application's own pictures (a product's photo, a banner) are not its screens.
    const named = SCREEN_NAMES.test(path);

    if (inScreens === true || (inScreens === null && named && size && size.width >= SCREEN_MIN.width && size.height >= SCREEN_MIN.height)) {
      result.screens.push({ path, bytes, ...(size ?? {}) });
    } else {
      result.skipped.push({ path, reason: inScreens === false ? 'picture outside --screens' : 'picture, not a screen', ...(size ?? {}) });
    }
  }

  function walkScreens(folderPath) {
    for (const entry of readdirSync(folderPath, { withFileTypes: true })) {
      const full = join(folderPath, entry.name);

      if (entry.isDirectory()) {
        walkScreens(full);
      } else if (entry.isFile() && PICTURES.has(extname(entry.name).toLowerCase())) {
        picture(full, full.replace(/\\/g, '/'), statSync(full).size, true);
      }
    }
  }
}

function totals(result) {
  const byLanguage = {};
  const skippedByReason = {};

  for (const file of result.files) {
    const key = file.dialect ? `SQL (${file.dialect})` : file.language;
    byLanguage[key] ??= { files: 0, lines: 0 };
    byLanguage[key].files++;
    byLanguage[key].lines += file.lines;
  }

  for (const skip of result.skipped) {
    skippedByReason[skip.reason] = (skippedByReason[skip.reason] ?? 0) + 1;
  }

  const code = result.files.filter((f) => CODE.has(f.language));

  return {
    files: result.files.length,
    lines: result.files.reduce((sum, f) => sum + f.lines, 0),
    codeFiles: code.length,
    codeLines: code.reduce((sum, f) => sum + f.lines, 0),
    byLanguage,
    skipped: result.skipped.length,
    skippedByReason,
    tables: result.tables.length,
    screens: result.screens.length,
  };
}

/**
 * The areas the readers take, one at a time: folders of at most AREA_LINES lines of code, a larger folder split by
 * its subfolders, the files directly in it an area of their own; a SQL script larger than an area is one by itself.
 */
export function areasOf(files, limit = AREA_LINES) {
  const code = files.filter((f) => CODE.has(f.language) || /page|view|JSP/.test(f.language));
  const areas = [];

  split('', code);

  return areas.map((area, k) => ({ id: `A-${String(k + 1).padStart(2, '0')}`, ...area }));

  function split(folder, inside) {
    const lines = inside.reduce((sum, f) => sum + f.lines, 0);

    if (inside.length === 0) {
      return;
    }

    if (lines <= limit || inside.length === 1) {
      areas.push({ name: folder || '(root)', paths: inside.map((f) => f.path), files: inside.length, lines });
      return;
    }

    const prefix = folder ? `${folder}/` : '';
    const direct = inside.filter((f) => !f.path.slice(prefix.length).includes('/'));
    const groups = new Map();

    for (const f of inside.filter((x) => !direct.includes(x))) {
      const sub = prefix + f.path.slice(prefix.length).split('/')[0];
      groups.set(sub, [...(groups.get(sub) ?? []), f]);
    }

    // Files directly in the folder: in areas of their own, by size.
    let chunk = [];
    let chunkLines = 0;

    for (const f of direct) {
      if (chunk.length && chunkLines + f.lines > limit) {
        areas.push({ name: `${folder || '(root)'} (files)`, paths: chunk.map((x) => x.path), files: chunk.length, lines: chunkLines });
        chunk = [];
        chunkLines = 0;
      }

      chunk.push(f);
      chunkLines += f.lines;
    }

    if (chunk.length) {
      areas.push({ name: `${folder || '(root)'} (files)`, paths: chunk.map((x) => x.path), files: chunk.length, lines: chunkLines });
    }

    for (const [sub, group] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
      split(sub, group);
    }
  }
}

/**
 * What reading it takes: the lines of code to read, about how many tokens they are (four characters a token), how
 * many reader passes (areas), and whether the developer is asked to narrow it (D9).
 */
export function estimate(result) {
  const codeBytes = result.files.filter((f) => CODE.has(f.language) || /page|view|JSP/.test(f.language)).reduce((sum, f) => sum + f.bytes, 0);

  return {
    lines: result.totals.codeLines,
    tokens: Math.round(codeBytes / 4),
    readers: result.areas.length,
    narrow: result.totals.codeLines > NARROW_ABOVE,
  };
}

/** The inventory as the developer reads it: totals, skips, tables, screens, areas and the estimate, in Markdown. */
export function summary(result) {
  const t = result.totals;
  const lines = [
    `# Inventory of ${basename(result.source.folder)}`,
    '',
    `${result.source.commit ? `Commit \`${result.source.commit.slice(0, 12)}\` · ` : ''}${result.source.date}`,
    '',
    `${t.files} files read, ${t.lines.toLocaleString('en')} lines; ${t.codeFiles} of code, ${t.codeLines.toLocaleString('en')} lines.`,
    '',
    '| Language | Files | Lines |',
    '|---|---|---|',
    ...Object.entries(t.byLanguage).sort((a, b) => b[1].lines - a[1].lines).map(([language, v]) => `| ${language} | ${v.files} | ${v.lines.toLocaleString('en')} |`),
    '',
    `Skipped: ${t.skipped}${t.skipped ? ` (${Object.entries(t.skippedByReason).map(([reason, count]) => `${reason} ${count}`).join(', ')})` : ''}.`,
    `Tables in DDL scripts: ${t.tables}${t.tables ? ` (${result.tables.map((x) => x.name).slice(0, 30).join(', ')}${t.tables > 30 ? ', ...' : ''})` : ''}.`,
    `Screens: ${t.screens}.`,
    '',
    `Areas for the readers: ${result.areas.length}.`,
    ...result.areas.map((a) => `- ${a.id} ${a.name}: ${a.files} files, ${a.lines.toLocaleString('en')} lines`),
    '',
    `Estimate: ${result.estimate.lines.toLocaleString('en')} lines of code, about ${result.estimate.tokens.toLocaleString('en')} tokens to read, ${result.estimate.readers} reader passes.`,
  ];

  if (result.estimate.narrow) {
    lines.push('', `More than ${NARROW_ABOVE.toLocaleString('en')} lines: pick the folders to modernize (--areas), one area per change.`);
  }

  return lines.join('\n') + '\n';
}

/** Writes the inventory into the state folder, which a .gitignore of its own keeps out of the repository. */
export function save(result, state) {
  mkdirSync(state, { recursive: true });

  const ignore = join(state, '..', '.gitignore');

  if (!existsSync(ignore)) {
    writeFileSync(ignore, '# The Logic Fabric plugin\'s working state (modernization): kept out of the repository.\n*\n');
  }

  writeFileSync(join(state, 'inventory.json'), JSON.stringify(result, null, 2) + '\n');
}

function main(args) {
  const options = { areas: [], screens: null };
  let folder = null;
  let state = null;
  let json = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--areas') options.areas = args[++i].split(',').map((a) => a.trim()).filter(Boolean);
    else if (args[i] === '--screens') options.screens = args[++i];
    else if (args[i] === '--state') state = args[++i];
    else if (args[i] === '--json') json = true;
    else folder = args[i];
  }

  if (!folder || !existsSync(folder) || !statSync(folder).isDirectory()) {
    console.error('Usage: node inventory.mjs <folder> [--areas <glob,glob>] [--screens <folder>] [--state <folder>] [--json]');
    process.exit(2);
  }

  const result = inventory(folder, options);
  const target = resolve(state ?? join(folder, STATE_FOLDER));

  save(result, target);
  process.stdout.write(json ? JSON.stringify(result, null, 2) + '\n' : `${summary(result)}\nWritten: ${relative(process.cwd(), join(target, 'inventory.json')) || join(target, 'inventory.json')}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
