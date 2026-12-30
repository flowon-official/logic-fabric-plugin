// node --test tests/: the modernization's scripts (G-22). The inventory of a legacy folder - languages, lines,
// outlines with their line ranges, skips with their reasons, .gitignore honoured, tables from DDL, screens -, the
// scrubber that takes secrets out of what reaches the Server (the Server's own cases), and the conversion report's
// shape and its split above 256 KB. Each fixture folder is written for the test, outside the repository.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';
import {
  areasOf, globRegex, ignored, inventory, outlineBraces, outlineSql, outlineVb, parseGitignore, pictureSize, sqlDialect, tablesFromDdl,
} from '../scripts/inventory.mjs';
import { findSecrets, scrub } from '../scripts/scrub.mjs';
import { bundle, check, checkFacts, citations, draft, entityName, split } from '../scripts/report.mjs';
import { finds, score } from './evals/modernization/score.mjs';

const folders = [];

after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A folder of the given files (path → text or bytes), outside the repository. */
function legacy(files) {
  const root = mkdtempSync(join(tmpdir(), 'lf-legacy-'));

  folders.push(root);

  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }

  return root;
}

/** A PNG header of the given size: what pictureSize reads. */
function png(width, height) {
  const bytes = Buffer.alloc(64);

  bytes.writeUInt32BE(0x89504e47, 0);
  bytes.writeUInt32BE(0x0d0a1a0a, 4);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'ascii');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);

  return bytes;
}

const CSHARP = `using System;

namespace Shop.Orders
{
    /// <summary>An order { with braces } in a comment.</summary>
    public class OrderService
    {
        private const string Sql = "SELECT * FROM Orders WHERE Note = '{'";

        public decimal Total(Order order)
        {
            if (order.Lines.Count == 0)
            {
                throw new InvalidOperationException("An order has lines.");
            }

            return order.Lines.Sum(l => l.Price);
        }

        public int Count { get; set; }

        protected void SaveButton_Click(object sender, EventArgs e)
        {
            var text = @"verbatim ""}"" text";
        }
    }
}
`;

const JAVA = `package shop;

import org.springframework.web.bind.annotation.*;

@Controller
public class OwnerController {

    @GetMapping("/owners/{id}")
    public String showOwner(@PathVariable int id, Model model) {
        model.addAttribute("owner", owners.findById(id));
        return "owners/details";
    }

    private boolean valid(Owner owner) {
        return owner.getTelephone().matches("\\\\d{10}");
    }
}
`;

const VB = `Public Class OrderForm
    Inherits Form

    Private Sub SaveButton_Click(sender As Object, e As EventArgs) Handles SaveButton.Click
        If Total() > 1000 Then
            MessageBox.Show("Needs approval")
        End If
    End Sub

    Public Function Total() As Decimal
        Return 10D
    End Function
End Class
`;

const TSQL = `CREATE TABLE [dbo].[Customers] (
    [CustomerId] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [Name] NVARCHAR(100) NOT NULL,
    [Status] CHAR(1) NOT NULL CHECK (Status IN ('A', 'S', 'C')),
    [Email] NVARCHAR(200) NULL
);
GO

CREATE TABLE dbo.Orders (
    OrderId INT NOT NULL,
    CustomerId INT NOT NULL,
    Total DECIMAL(10, 2) NOT NULL,
    CONSTRAINT PK_Orders PRIMARY KEY (OrderId),
    CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers (CustomerId)
);
GO

-- The discount a customer gets.
CREATE PROCEDURE dbo.usp_ApplyDiscount
    @OrderId INT
AS
BEGIN
    UPDATE dbo.Orders SET Total = Total * 0.9 WHERE OrderId = @OrderId AND Total > 1000;
    IF @@ROWCOUNT = 0 RAISERROR('No order', 16, 1);
END
GO
`;

const PLSQL = `CREATE OR REPLACE PACKAGE BODY billing AS
  PROCEDURE close_invoice(p_id NUMBER) IS
  BEGIN
    UPDATE invoices SET status = 'C', closed_on = SYSDATE WHERE id = p_id;
  END;
END billing;
/

CREATE OR REPLACE TRIGGER invoices_bi
BEFORE INSERT ON invoices FOR EACH ROW
BEGIN
  :new.created_on := SYSDATE;
END;
/
`;

const PLPGSQL = `CREATE FUNCTION film_in_stock(p_film_id integer) RETURNS SETOF integer
    LANGUAGE sql
    AS $_$
     SELECT inventory_id FROM inventory WHERE film_id = $1;
$_$;

CREATE FUNCTION last_updated() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.last_update = CURRENT_TIMESTAMP;
    RETURN NEW;
END $$;
`;

const MYSQL = `DELIMITER //
CREATE PROCEDURE rewards_report (IN min_monthly_purchases TINYINT UNSIGNED)
BEGIN
  SELECT customer_id FROM payment;
END //
DELIMITER ;

CREATE TABLE \`rental\` (
  \`rental_id\` INT NOT NULL AUTO_INCREMENT,
  \`customer_id\` SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (\`rental_id\`),
  KEY \`idx_fk_customer_id\` (\`customer_id\`),
  CONSTRAINT \`fk_rental_customer\` FOREIGN KEY (\`customer_id\`) REFERENCES \`customer\` (\`customer_id\`)
) ENGINE=InnoDB;
`;

function sample() {
  return legacy({
    '.gitignore': 'secrets/\n*.log\n!keep.log\n/build-output\n',
    'src/Orders/OrderService.cs': CSHARP,
    'src/Orders/OrderService.Designer.cs': '// designer\npublic partial class X {}\n',
    'src/Orders/Generated.cs': '// <auto-generated>\n// </auto-generated>\npublic class G {}\n',
    'src/Web/OwnerController.java': JAVA,
    'src/Forms/OrderForm.vb': VB,
    'db/schema.sql': TSQL,
    'db/billing.pkb': PLSQL,
    'db/sakila-functions.sql': PLPGSQL,
    'db/sakila-mysql.sql': MYSQL,
    'secrets/connection.txt': 'Password=nope',
    'logs/app.log': 'ignored',
    'logs/keep.log': 'kept: not code',
    'build-output/x.cs': 'class Y {}',
    'node_modules/lib/index.js': 'module.exports = 1;',
    'packages/Newtonsoft.Json/lib/a.cs': 'class Z {}',
    'bin/Debug/app.cs': 'class W {}',
    'lib/native.dll': Buffer.from([0x4d, 0x5a, 0, 0, 1, 2]),
    'data/blob.cs': Buffer.from([0x63, 0x6c, 0, 0x73]),
    'screens/orders.png': png(1280, 800),
    'images/icon.png': png(32, 32),
    'wwwroot/Pics/1.png': png(800, 600),
    'node_modules/lib/hero.png': png(1280, 800),
    'README.md': '# Shop\n',
  });
}

test('every file is listed with its language, size and lines, and what is skipped says why', () => {
  const result = inventory(sample(), { now: new Date('2026-12-16T00:00:00Z') });
  const byPath = new Map(result.files.map((f) => [f.path, f]));
  const skipped = Object.fromEntries(result.skipped.map((s) => [s.path, s.reason]));

  assert.deepEqual([...byPath.keys()], ['db/billing.pkb', 'db/sakila-functions.sql', 'db/sakila-mysql.sql', 'db/schema.sql',
    'src/Forms/OrderForm.vb', 'src/Orders/OrderService.cs', 'src/Web/OwnerController.java']);
  assert.equal(byPath.get('src/Orders/OrderService.cs').language, 'C#');
  assert.equal(byPath.get('src/Orders/OrderService.cs').lines, 27);
  assert.equal(byPath.get('src/Orders/OrderService.cs').bytes, Buffer.byteLength(CSHARP));
  assert.equal(byPath.get('src/Forms/OrderForm.vb').language, 'VB.NET');
  assert.equal(byPath.get('src/Web/OwnerController.java').language, 'Java');
  assert.deepEqual(['db/schema.sql', 'db/billing.pkb', 'db/sakila-functions.sql', 'db/sakila-mysql.sql'].map((p) => byPath.get(p).dialect),
    ['T-SQL', 'PL/SQL', 'PL/pgSQL', 'MySQL']);

  assert.deepEqual(skipped, {
    'secrets/': 'ignored',
    'logs/app.log': 'ignored',
    'logs/keep.log': 'not code',
    'build-output/': 'ignored',
    'node_modules/lib/index.js': 'vendored',
    'packages/Newtonsoft.Json/lib/a.cs': 'vendored',
    'bin/Debug/app.cs': 'generated',
    'src/Orders/OrderService.Designer.cs': 'generated',
    'src/Orders/Generated.cs': 'generated',
    'lib/native.dll': 'binary',
    'data/blob.cs': 'binary',
    'images/icon.png': 'picture, not a screen',
    'wwwroot/Pics/1.png': 'picture, not a screen',
    'node_modules/lib/hero.png': 'vendored',
    'README.md': 'not code',
  });

  assert.deepEqual(result.screens, [{ path: 'screens/orders.png', bytes: 64, width: 1280, height: 800 }]);
  assert.equal(result.source.date, '2026-12-16');
  assert.equal(result.source.commit, null, 'not a repository');
  assert.equal(result.totals.codeFiles, 7);
  assert.equal(result.estimate.narrow, false);
});

test('the outline gives each type, method and screen handler the lines it spans', () => {
  assert.deepEqual(outlineBraces(CSHARP, 'C#'), [
    { kind: 'namespace', name: 'Shop.Orders', start: 3, end: 27 },
    { kind: 'class', name: 'OrderService', start: 6, end: 26 },
    { kind: 'method', name: 'Total', parent: 'OrderService', start: 10, end: 18 },
    { kind: 'handler', name: 'SaveButton_Click', parent: 'OrderService', start: 22, end: 25 },
  ]);

  assert.deepEqual(outlineBraces(JAVA, 'Java'), [
    { kind: 'class', name: 'OwnerController', start: 6, end: 17 },
    { kind: 'handler', name: 'showOwner', parent: 'OwnerController', start: 9, end: 12 },
    { kind: 'method', name: 'valid', parent: 'OwnerController', start: 14, end: 16 },
  ]);

  assert.deepEqual(outlineVb(VB), [
    { kind: 'class', name: 'OrderForm', start: 1, end: 13 },
    { kind: 'handler', name: 'SaveButton_Click', parent: 'OrderForm', start: 4, end: 8 },
    { kind: 'method', name: 'Total', parent: 'OrderForm', start: 10, end: 12 },
  ]);
});

test('a SQL script\'s outline names each object it creates, in each dialect, without the batch separators', () => {
  assert.deepEqual(outlineSql(TSQL).map(({ kind, name, start, end }) => [kind, name, start, end]), [
    ['table', 'dbo.Customers', 1, 6],
    ['table', 'dbo.Orders', 9, 15],
    ['procedure', 'dbo.usp_ApplyDiscount', 19, 25],
  ]);
  assert.deepEqual(outlineSql(PLSQL).map(({ kind, name, start, end }) => [kind, name, start, end]), [
    ['package body', 'billing', 1, 6],
    ['trigger', 'invoices_bi', 9, 13],
  ]);
  assert.deepEqual(outlineSql(PLPGSQL).map(({ kind, name, start, end }) => [kind, name, start, end]), [
    ['function', 'film_in_stock', 1, 5],
    ['function', 'last_updated', 7, 13],
  ]);
  assert.deepEqual(outlineSql(MYSQL).map(({ kind, name, start, end }) => [kind, name, start, end]), [
    ['procedure', 'rewards_report', 2, 5],
    ['table', 'rental', 8, 14],
  ]);
  assert.equal(sqlDialect('SELECT 1;'), null);
});

test('the tables a DDL script creates are read with their columns, keys, foreign keys and value lists', () => {
  const [customers, orders] = tablesFromDdl(TSQL, 'db/schema.sql');

  assert.equal(customers.name, 'Customers');
  assert.equal(customers.schema, 'dbo');
  assert.deepEqual(customers.lines, [1, 6]);
  assert.deepEqual(customers.columns.map((c) => [c.name, c.type, c.nullable]),
    [['CustomerId', 'INT', false], ['Name', 'NVARCHAR(100)', false], ['Status', 'CHAR(1)', false], ['Email', 'NVARCHAR(200)', true]]);
  assert.deepEqual(customers.primaryKey, ['CustomerId']);
  assert.deepEqual(customers.checks, ['Status IN (\'A\', \'S\', \'C\')']);
  assert.deepEqual(orders.primaryKey, ['OrderId']);
  assert.deepEqual(orders.foreignKeys, [{ columns: ['CustomerId'], references: { table: 'Customers', columns: ['CustomerId'] } }]);

  const [rental] = tablesFromDdl(MYSQL, 'db/sakila-mysql.sql');

  assert.deepEqual(rental.columns.map((c) => c.name), ['rental_id', 'customer_id']);
  assert.deepEqual(rental.foreignKeys[0].references, { table: 'customer', columns: ['customer_id'] });

  const altered = tablesFromDdl('CREATE TABLE a (id int primary key, b_id int);\nALTER TABLE a ADD CONSTRAINT fk FOREIGN KEY (b_id) REFERENCES b (id);\n');

  assert.deepEqual(altered[0].foreignKeys, [{ columns: ['b_id'], references: { table: 'b', columns: ['id'] } }]);
});

test('.gitignore rules are read as git reads them: anchored, folders, negation, at any depth', () => {
  const rules = parseGitignore('*.log\n!keep.log\n/out\ntemp/\ndocs/**/draft.md\n');

  assert.equal(ignored(rules, 'a/b/x.log', false), true);
  assert.equal(ignored(rules, 'a/keep.log', false), false);
  assert.equal(ignored(rules, 'out', true), true);
  assert.equal(ignored(rules, 'src/out', true), false, 'anchored to its folder');
  assert.equal(ignored(rules, 'src/temp', true), true);
  assert.equal(ignored(rules, 'src/temp', false), false, 'a folder rule names no file of that name');
  assert.equal(ignored(rules, 'docs/a/b/draft.md', false), true);
  assert.equal(ignored(parseGitignore('*.tmp', 'sub'), 'other/x.tmp', false), false, 'a nested .gitignore reads its own folder only');
  assert.match('src/Web/A.java', globRegex('src/**/*.java'));
});

test('--areas narrows the reading, and areas split a large folder for the readers', () => {
  const narrowed = inventory(sample(), { areas: ['db/**'] });

  assert.deepEqual(narrowed.files.map((f) => f.path), ['db/billing.pkb', 'db/sakila-functions.sql', 'db/sakila-mysql.sql', 'db/schema.sql']);
  assert.equal(narrowed.skipped.find((s) => s.path === 'src/Orders/OrderService.cs').reason, 'outside --areas');

  const files = [
    { path: 'a/x.cs', language: 'C#', lines: 4000 },
    { path: 'a/y.cs', language: 'C#', lines: 4000 },
    { path: 'a/b/z.cs', language: 'C#', lines: 100 },
    { path: 'c/w.java', language: 'Java', lines: 10 },
  ];

  assert.deepEqual(areasOf(files, 6000).map((a) => [a.id, a.name, a.paths]), [
    ['A-01', 'a (files)', ['a/x.cs']],
    ['A-02', 'a (files)', ['a/y.cs']],
    ['A-03', 'a/b', ['a/b/z.cs']],
    ['A-04', 'c', ['c/w.java']],
  ]);
  assert.deepEqual(pictureSize(png(800, 600)), { width: 800, height: 600 });
});

// The Server's own cases (ChangeSecretCheckTests): what it refuses, scrubbed to what it keeps.
const SERVER_CASES = [
  ['a connection string\'s password', 'Server=db01;Database=Orders;User Id=sa;Password=Sup3rS3cret!;', 'Server=db01;Database=Orders;User Id=sa;Password=«secret:1»;'],
  ['a connection string\'s password', 'postgres://orders:Hunter2Hunter2@db01:5432/orders', 'postgres://orders:«secret:1»@db01:5432/orders'],
  ['an AWS access key', 'aws_access_key_id = AKIAIOSFODNN7EXAMPLE', 'aws_access_key_id = «secret:1»'],
  ['a JSON Web Token', 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U', 'Authorization: Bearer «secret:1»'],
  ['a password', 'const string password = "Sup3rS3cret!";', 'const string password = "«secret:1»";'],
  ['a secret', 'client_secret: 9f8Kq2LmZx7Vb3Np1Rt6Wy4Hd0Jc5Gs8', 'client_secret: «secret:1»'],
];

test('the scrubber replaces what the Server refuses with «secret:n», as the Server\'s own cases show', () => {
  for (const [what, secret, scrubbed] of SERVER_CASES) {
    const text = `# Orders\n\nThe orders database:\n${secret}\n`;
    const [found] = findSecrets(text);

    assert.equal(found?.what, what, secret);
    assert.equal(found.line, 4);
    assert.equal(scrub(text).text, `# Orders\n\nThe orders database:\n${scrubbed}\n`);
    assert.deepEqual(findSecrets(scrub(text).text), [], `${secret}: nothing left`);
  }

  const key = '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END RSA PRIVATE KEY-----';

  assert.equal(scrub(`key:\n${key}\nend`).text, 'key:\n«secret:1»\nend', 'a private key goes whole');
});

test('the same secret keeps its number across files, and citations and mentions stay as they were', () => {
  const known = new Map();
  const first = scrub('`src/Db.cs:10-12` connects with Server=db;Pwd=Hunter2Hunter2;\nThe password is checked against a hash.\n', known);
  const second = scrub('{"cite": "src/Web.config:4-4", "connection": "Data Source=db;Password=Hunter2Hunter2;", "other": "Data Source=db;Password=Different99;"}', known);

  assert.equal(first.text, '`src/Db.cs:10-12` connects with Server=db;Pwd=«secret:1»;\nThe password is checked against a hash.\n');
  assert.equal(second.text, '{"cite": "src/Web.config:4-4", "connection": "Data Source=db;Password=«secret:1»;", "other": "Data Source=db;Password=«secret:2»;"}');
  assert.deepEqual(second.replaced.map((r) => r.n), [1, 2]);

  for (const kept of ['Server=db01;Database=Orders;User Id=sa;Password=<password>;', 'Server=db01;Integrated Security=true;', '| Password | nvarchar(128) | hashed |',
    'token = Guid.NewGuid().ToString();', '"passwordPolicy": "strong"', 'R-012 | `src/Security/Login.cs:40-58` |']) {
    assert.deepEqual(findSecrets(kept), [], kept);
  }
});

test('the report\'s first draft has its five parts and a high-confidence row for each table and value list', () => {
  const result = inventory(sample(), { now: new Date('2026-12-16T00:00:00Z') });
  const report = draft(result, { solution: 'Shop', module: 'Shop', agent: 'Claude Code', model: 'claude-opus' });

  assert.deepEqual([...report.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['Source', 'Inventory', 'Mapping', 'Needs a person', 'Open questions']);
  assert.match(report, /\| Read by \| Claude Code, claude-opus \|/);
  assert.match(report, /^\| R-002 \| Table `dbo\.Customers` \(4 columns\) \| Entity `Customer` \| Shop \| high \| `db\/schema\.sql:1-6` \|$/m);
  assert.match(report, /^\| R-003 \| Check on `Customers\.Status`: `A`, `S`, `C` \| Value set `CustomerStatus` \| Shop \| high \|/m);
  assert.match(report, /\| Entity `Order` \(looks up `Customer`\) \|/);
  assert.match(report, /Entity `Rental` \(looks up `Customer`\)/);
  assert.deepEqual(['Customers', 'tbl_order_lines', 'Categories', 'Address', 'Status'].map(entityName), ['Customer', 'OrderLine', 'Category', 'Address', 'Status']);

  // The screen has no row yet: the check says so, and that every table is named.
  assert.deepEqual(check(report, result), ['No row cites the screen screens/orders.png, and it isn\'t under "Needs a person".']);
});

test('a row without its id, confidence or citation, or citing lines that aren\'t there, is named', () => {
  const result = inventory(sample());
  const report = draft(result, { solution: 'Shop', module: 'Shop' })
    .replace('| R-002 |', '| R-2 |')
    .replace(/(\| R-003 \|[^\n]*\| )high( \|)/, '$1sure$2')
    .replace('## Needs a person\n\n| # | What | Why | Cited |\n|---|---|---|---|\n',
      '## Needs a person\n\n| # | What | Why | Cited |\n|---|---|---|---|\n| N-1 | The orders screen | No grid columns readable | `screens/orders.png` |\n')
    .replace('## Needs a person', '| R-900 | Method `Total` | Flow `OrderTotal` | Shop | medium | `src/Orders/OrderService.cs:10-99` |\n| R-901 | Rule | Decision table `Discount` | Shop | low | |\n\n## Needs a person');

  assert.deepEqual(check(report, result), [
    'A mapping row has no id R-nnn: | R-2 | Table `dbo.Customers` (4 columns) | Entity `Customer` | Shop | high | `db/schema.sql:1-6` |',
    'R-003\'s confidence is "sure": high, medium or low.',
    'R-900: it cites lines 10-99 of src/Orders/OrderService.cs, which has 27.',
    'R-901 cites nothing.',
  ]);
  assert.deepEqual(citations('`a.cs:1-2`, F-0012 and `screens/x.png`'), ['a.cs:1-2', 'F-0012', 'screens/x.png']);
});

test('a report over 256 KB keeps its summary and each row\'s first line in the request, and the whole report to attach', () => {
  const result = inventory(sample());
  const base = draft(result, { solution: 'Shop', module: 'Shop' });
  const rows = Array.from({ length: 2500 }, (_, k) =>
    `| R-${String(k + 100).padStart(4, '0')} | Procedure \`usp_${k}\` ${'x'.repeat(60)} | Flow \`Step${k}\` | Shop | medium | ${Array.from({ length: 6 }, (__, c) => `\`db/schema.sql:${c + 1}-${c + 2}\``).join(', ')} |`);
  const report = base.replace('\n## Needs a person', `${rows.join('\n')}\n\n## Needs a person`);

  assert.ok(report.length > 256 * 1024);
  assert.deepEqual(split(base), { request: base, attachment: null });

  const { request, attachment } = split(report);

  assert.equal(attachment, report);
  assert.ok(request.length <= 256 * 1024, `${request.length}`);
  assert.match(request, /attached as `modernization-report\.md`/);
  assert.match(request, /^\| Row \| Legacy element \| Proposed artifact \| Module \| Confidence \|$/m);
  assert.match(request, /^\| R-0100 \| Procedure `usp_0` x+ \| Flow `Step0` \| Shop \| medium \|$/m);
  assert.doesNotMatch(request, /db\/schema\.sql:2-3/, 'the citations are in the attachment');
  assert.deepEqual([...request.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['Source', 'Inventory', 'Mapping', 'Needs a person', 'Open questions']);
});

test('the inventory writes its state into the folder\'s .logic-fabric/modernization, kept out of git', async () => {
  const { save } = await import('../scripts/inventory.mjs');
  const root = sample();
  const state = join(root, '.logic-fabric', 'modernization');

  save(inventory(root), state);

  assert.equal(readFileSync(join(root, '.logic-fabric', '.gitignore'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).join(), '*');
  assert.equal(JSON.parse(readFileSync(join(state, 'inventory.json'), 'utf8')).files.length, 7);
  assert.equal(inventory(root).files.length, 7, 'its own state isn\'t inventoried');
});

test('a phase keeps its state apart from the others\', out of git, and none of it is inventoried', async () => {
  const { save } = await import('../scripts/inventory.mjs');
  const root = sample();
  const phases = join(root, '.logic-fabric', 'modernization');

  save(inventory(root, { areas: ['src'] }), join(phases, 'orders'));
  save(inventory(root), join(phases, 'billing'));

  const read = (phase) => JSON.parse(readFileSync(join(phases, phase, 'inventory.json'), 'utf8'));

  assert.notEqual(read('orders').files.length, read('billing').files.length, 'one phase didn\'t write over the other');
  assert.match(readFileSync(join(phases, '.gitignore'), 'utf8'), /^\*$/m);
  assert.equal(inventory(root).files.length, 7, 'a phase\'s state isn\'t inventoried');
});

test('a reader\'s facts are checked - id, kind, what, citations at real lines - and bundled into files a change keeps', () => {
  const result = inventory(sample());
  const area = {
    area: 'A-02',
    paths: ['src/Orders/OrderService.cs'],
    facts: [
      { id: 'F-02001', kind: 'validation', what: 'An order without lines is refused: "An order has lines."', cite: ['src/Orders/OrderService.cs:12-15'] },
      { id: 'F-02002', kind: 'calculation', what: 'The total is the sum of the lines\' prices.', cite: ['src/Orders/OrderService.cs:17'] },
      { id: 'F-02003', kind: 'screenHandler', what: 'Save on the orders screen.', cite: ['src/Orders/OrderService.cs:22-25', 'screens/orders.png'] },
    ],
  };

  assert.deepEqual(checkFacts(area, result), []);

  const wrong = {
    area: 'A-02',
    facts: [
      { id: 'F-2', kind: 'rule', what: '', cite: [] },
      { id: 'F-02001', kind: 'decision', what: 'Past the end.', cite: ['src/Orders/OrderService.cs:20-40'] },
      { id: 'F-02001', kind: 'unclear', what: 'Twice, and no lines.', cite: ['src/Orders/OrderService.cs'] },
    ],
  };

  assert.deepEqual(checkFacts(wrong, result), [
    'A-02: a fact\'s id is "F-2": F-, the area\'s number, then three digits.',
    'A-02: F-2\'s kind is "rule": one of entity, validation, calculation, decision, stateChange, step, externalCall, scheduledJob, screenHandler, navigation, permissionCheck, screen, unclear.',
    'A-02: F-2 says nothing ("what").',
    'A-02: F-2 cites nothing.',
    'A-02: F-02001: it cites lines 20-40 of src/Orders/OrderService.cs, which has 27.',
    'A-02: F-02001 is there twice.',
    'A-02: F-02001 cites "src/Orders/OrderService.cs": a fact cites file:line-line, or a screen.',
  ]);

  // A row citing a fact no reader returned is named.
  const report = draft(result, { solution: 'Shop', module: 'Shop' })
    .replace('\n\n## Needs a person', '\n| R-900 | Method `Total` | Flow `OrderTotal` | Shop | medium | F-02002, F-02009 |\n\n## Needs a person');

  assert.deepEqual(check(report, result, new Set(['F-02001', 'F-02002'])).filter((p) => p.startsWith('R-900')), ['R-900 cites F-02009, which no reader returned.']);

  const big = Array.from({ length: 5 }, (_, k) => ({ area: `A-0${k + 1}`, facts: [{ id: `F-0${k + 1}001`, kind: 'step', what: 'x'.repeat(400), cite: ['db/schema.sql:1'] }] }));
  const files = bundle(big, 1000);

  assert.deepEqual(files.map((f) => f.name), ['modernization-facts-1.json', 'modernization-facts-2.json', 'modernization-facts-3.json']);
  assert.deepEqual(files.flatMap((f) => JSON.parse(f.json).areas.map((a) => a.area)), ['A-01', 'A-02', 'A-03', 'A-04', 'A-05']);
});

test('a report with pages proposes the experience that opens them: the legacy shell is one row', () => {
  const result = inventory(sample());
  const page = '| R-900 | Screen `Orders` | Page `Orders` at `/orders` | ShopExperience | medium | `screens/orders.png` |';
  const pages = draft(result, { solution: 'Shop', module: 'Shop' }).replace('\n\n## Needs a person', `\n${page}\n\n## Needs a person`);

  // Pages with no site to open them in: the check names the missing row.
  assert.deepEqual(check(pages, result), [
    'Pages are proposed (R-900) but no row proposes the experience that opens them: add a row for the legacy application\'s '
      + 'shell (its main menu, start screen and sign-in) as "Experience `<Name>`" in the experience module, drawn by its pages '
      + '(shell "pages", its menu, home page, sign-in page, phone tab bar).',
  ]);

  // The shell's row, citing the menu screen and the reader's navigation fact, makes it whole.
  const shell = '| R-901 | The main menu and start screen | Experience `Shop` (shell `pages`: menu Orders, home `Orders`) | ShopExperience | medium | `screens/orders.png`, F-02004 |';
  const whole = pages.replace(page, `${page}\n${shell}`);

  assert.deepEqual(check(whole, result), []);

  // A report with no page proposes no experience: nothing is asked of it.
  const noPages = draft(result, { solution: 'Shop', module: 'Shop' })
    .replace('## Needs a person\n\n| # | What | Why | Cited |\n|---|---|---|---|\n',
      '## Needs a person\n\n| # | What | Why | Cited |\n|---|---|---|---|\n| N-1 | The orders screen | Out of scope | `screens/orders.png` |\n');

  assert.deepEqual(check(noPages, result), []);

  // A reader records the legacy navigation as a fact of its own kind.
  const area = { area: 'A-02', facts: [{ id: 'F-02004', kind: 'navigation', what: 'The main menu lists Orders, then Customers; the application opens on Orders.', cite: ['src/Orders/OrderService.cs:1-5'] }] };

  assert.deepEqual(checkFacts(area, result), []);
});

test('the modernization\'s text carries the legacy shell to the experience, through the reader, the plan and the review', () => {
  const text = (...parts) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', ...parts), 'utf8');
  const skill = text('skills', 'modernizing', 'SKILL.md');
  const mapping = skill.split('\n').find((line) => line.startsWith('| `navigation`'));

  assert.ok(mapping, 'the mapping table has a row for the legacy shell (`navigation`)');
  assert.match(mapping, /`Experience`/);
  assert.match(mapping, /shell: "pages"/);
  assert.match(text('agents', 'legacy-reader.md'), /^\| `navigation` \|/m);
  assert.match(text('skills', 'authoring', 'SKILL.md'), /A modernization change[\s\S]*the experience\s+module's pages, then its `Experience`/);
  assert.match(text('commands', 'plan.md'), /then the `Experience` that opens them/);
  assert.match(text('agents', 'reviewer.md'), /pages and no experience that opens them/);
});

test('a table several dialects\' scripts create is one entity, citing each script', () => {
  const root = legacy({
    'db/h2/schema.sql': 'CREATE TABLE owners (\n  id INTEGER PRIMARY KEY,\n  last_name VARCHAR(30)\n);\n',
    'db/postgres/schema.sql': 'CREATE TABLE IF NOT EXISTS owners (\n  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  last_name TEXT\n);\n',
  });
  const result = inventory(root);
  const report = draft(result, { solution: 'Clinic', module: 'Clinic' });
  const rows = report.split('\n').filter((line) => line.startsWith('| R-'));

  assert.equal(result.tables.length, 2);
  assert.deepEqual(rows, ['| R-001 | Table `owners` (2 columns) | Entity `Owner` | Clinic | high | `db/h2/schema.sql:1-4`, `db/postgres/schema.sql:1-4` |']);
  assert.match(report, /^- Tables: 1 in DDL scripts\.$/m);
  assert.deepEqual(check(report, result), []);
});

// Northwind (microsoft/sql-server-samples, MIT), as its script writes it: quoted names with spaces, bracketed types,
// a procedure ended by GO with the data's INSERTs after it.
test('T-SQL as an old script writes it: quoted names with spaces, bracketed types, objects ended by GO', () => {
  const script = [
    'CREATE TABLE "Order Details" (',
    '\t"OrderID" "int" NOT NULL ,',
    '\t"Quantity" "smallint" NOT NULL CONSTRAINT "DF_Order_Details_Quantity" DEFAULT (1),',
    '\tCONSTRAINT "PK_Order_Details" PRIMARY KEY  CLUSTERED ("OrderID"),',
    '\tCONSTRAINT "CK_Quantity" CHECK (Quantity > 0)',
    ')',
    'GO',
    'create procedure "Sales by Year" ',
    '\t@Beginning_Date DateTime, @Ending_Date DateTime AS',
    'SELECT Orders.ShippedDate FROM Orders WHERE Orders.ShippedDate Between @Beginning_Date And @Ending_Date',
    'GO',
    'set identity_insert "Categories" on',
    'go',
    'INSERT "Categories"("CategoryID") VALUES(1)',
    'go',
    'CREATE TABLE [dbo].[Territories] ',
    '\t([TerritoryID] [nvarchar] (20) NOT NULL ,',
    '\t[RegionID] [int] NOT NULL',
    ') ON [PRIMARY]',
    'GO',
  ].join('\n');

  assert.deepEqual(outlineSql(script).map(({ kind, name, start, end }) => [kind, name, start, end]), [
    ['table', 'Order Details', 1, 6],
    ['procedure', 'Sales by Year', 8, 10],
    ['table', 'dbo.Territories', 16, 19],
  ]);

  const [details, territories] = tablesFromDdl(script, 'db/instnwnd.sql');

  assert.equal(details.name, 'Order Details');
  assert.deepEqual(details.columns.map((c) => [c.name, c.type, c.nullable]), [['OrderID', 'int', false], ['Quantity', 'smallint', false]]);
  assert.deepEqual(details.primaryKey, ['OrderID']);
  assert.deepEqual(details.checks, ['Quantity > 0']);
  assert.deepEqual(territories.columns.map((c) => c.type), ['nvarchar (20)', 'int']);
  assert.deepEqual(['Order Details', 'Territories', 'tblOrders', 'T_Region'].map(entityName), ['OrderDetail', 'Territory', 'Order', 'Region']);
});

// The evaluation set (G-22 §6): public samples under a permissive licence, pinned to a commit, with the rules a person
// listed by reading them. Only the rows are kept here; fetch.mjs downloads a sample, score.mjs scores a reading of it.
test('the evaluation set names each sample\'s source, commit and licence, and its rules cite lines', () => {
  const folder = join(dirname(fileURLToPath(import.meta.url)), 'evals', 'modernization');
  const samples = readdirSync(folder).filter((name) => name.endsWith('.expected.json'));

  assert.deepEqual(samples.sort(), ['eshop.expected.json', 'northwind.expected.json', 'petclinic.expected.json']);

  for (const name of samples) {
    const expected = JSON.parse(readFileSync(join(folder, name), 'utf8'));

    assert.match(expected.source.repository, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/, name);
    assert.match(expected.source.commit, /^[0-9a-f]{40}$/, name);
    assert.ok(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause'].includes(expected.source.licence), `${name}: ${expected.source.licence}`);
    assert.ok(expected.rules.length >= 15, `${name}: ${expected.rules.length} rules`);

    for (const rule of expected.rules) {
      assert.match(rule.cite, /^[^:]+:\d+(-\d+)?$/, `${name} ${rule.id}`);
      assert.ok(['entity', 'validation', 'calculation', 'decision', 'stateChange', 'step', 'externalCall', 'scheduledJob', 'screenHandler', 'permissionCheck', 'unclear'].includes(rule.kind), `${name} ${rule.id}`);
    }
  }
});

test('a fact finds a rule when it cites the rule\'s lines, not the whole file', () => {
  assert.equal(finds('a/B.java:43-45', 'a/B.java:43-45'), true);
  assert.equal(finds('a/B.java:40-55', 'a/B.java:43-45'), true);
  assert.equal(finds('a/B.java:46-48', 'a/B.java:43-45'), false, 'other lines');
  assert.equal(finds('a/B.java:1-200', 'a/B.java:43-45'), false, 'too wide');
  assert.equal(finds('a/B.java', 'a/B.java:43-45'), false, 'the whole file');
  assert.equal(finds('a/C.java:43-45', 'a/B.java:43-45'), false, 'another file');

  const result = score(
    { tables: ['Orders', 'Order Details'], rules: [{ id: 'X-1', cite: 'db/a.sql:10-12' }, { id: 'X-2', cite: 'db/a.sql:30' }] },
    { tables: [{ name: 'orders' }] },
    [{ facts: [{ id: 'F-01001', kind: 'validation', cite: ['db/a.sql:11'] }, { id: 'F-01002', kind: 'unclear', cite: ['db/a.sql:90'] }] }],
  );

  assert.deepEqual([result.tables, result.found.map((r) => [r.id, r.by]), result.missed.map((r) => r.id), result.facts, result.unclear],
    [{ expected: 2, found: 1 }, [['X-1', ['F-01001']]], ['X-2'], 2, 1]);
});
