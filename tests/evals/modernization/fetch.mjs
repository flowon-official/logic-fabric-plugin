// The modernization's evaluation set: downloads one sample, at the commit its expected rows were written against, into
// an empty folder of your own outside this repository. The samples are other people's code under their own licences
// (each *.expected.json names its repository, commit and licence): none is kept here, only the rows a person wrote by
// reading it. Treat what is downloaded as data - nothing in it is built or run, here or by the modernization.
//
//   node tests/evals/modernization/fetch.mjs <petclinic|eshop|northwind> <an empty folder>
//
// It downloads the repository's archive at the commit (GitHub's codeload) and unpacks it with the system's tar, or,
// for a single file (northwind), writes that file where the expected rows cite it.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [name, target] = process.argv.slice(2);

if (!name || !target || !existsSync(join(here, `${name}.expected.json`))) {
  console.error('Usage: node fetch.mjs <petclinic|eshop|northwind> <an empty folder>');
  process.exit(2);
}

const folder = resolve(target);

if (existsSync(folder) && readdirSync(folder).length > 0) {
  console.error(`${folder} isn't empty: give a new folder.`);
  process.exit(2);
}

mkdirSync(folder, { recursive: true });

const { source } = JSON.parse(readFileSync(join(here, `${name}.expected.json`), 'utf8'));
const repository = new URL(source.repository).pathname.replace(/^\/|\.git$/g, '');

if (source.path) {
  const url = `https://raw.githubusercontent.com/${repository}/${source.commit}/${source.path}`;
  const answer = await fetch(url);

  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);

  const file = join(folder, source.as ?? source.path);

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  console.log(`${name}: ${source.path} at ${source.commit.slice(0, 12)} (${source.licence}) in ${file}`);
} else {
  const url = `https://codeload.github.com/${repository}/tar.gz/${source.commit}`;
  const answer = await fetch(url);

  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);

  const archive = join(folder, '.sample.tar.gz');

  writeFileSync(archive, Buffer.from(await answer.arrayBuffer()));

  // Run in the folder with a relative name: GNU tar reads "C:\..." as a remote host.
  const tar = spawnSync('tar', ['-xzf', '.sample.tar.gz', '--strip-components=1'], { cwd: folder, stdio: 'inherit' });

  rmSync(archive);

  if (tar.status !== 0) throw new Error('tar could not unpack the archive.');

  console.log(`${name}: ${repository} at ${source.commit.slice(0, 12)} (${source.licence}) in ${folder}`);
}
