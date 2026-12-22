#!/usr/bin/env node
// Install this repo from a canopy-mono checkout's packages, as packed tarballs (ledger L1674, ruling (b)).
//
//   node scripts/install-from-packs.mjs [--from <canopy-mono checkout>] [-- <extra npm install args>]
//   npm run install-from-packs -- --from /path/to/canopy-mono
//
// Why: the platform's packages use `workspace:^` among themselves, which npm refuses (EUNSUPPORTEDPROTOCOL),
// and some of the ones this repo needs are not on npm yet. `pnpm pack` rewrites `workspace:^` to real versions,
// so the packs install where the folders do not. Nothing leaves the machine: the packs go to .packs/ here.
//
// package.json is pointed at the packs only for the install and put back byte for byte afterwards, so a
// checkout never commits a machine path. Until the packages are published (an after-alpha step), use this
// instead of a plain `npm install`.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { packNames, pointAtPacks } from './packs.mjs';

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const dash = args.indexOf('--');
const npmExtra = dash >= 0 ? args.slice(dash + 1) : [];
const own = dash >= 0 ? args.slice(0, dash) : args;
const fromAt = own.indexOf('--from');
const from = path.resolve(
  fromAt >= 0 ? own[fromAt + 1] ?? '' : process.env.CANOPY_MONO ?? path.join(repo, '..', 'canopy-mono'),
);

if (!existsSync(path.join(from, 'pnpm-workspace.yaml')) || !existsSync(path.join(from, 'packages'))) {
  console.error(`not a canopy-mono checkout: ${from}\n(give one with --from <path> or CANOPY_MONO=<path>)`);
  process.exit(2);
}

function run(cmd, cmdArgs, cwd) {
  const r = spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`${cmd} ${cmdArgs.join(' ')} failed (exit ${r.status ?? r.signal})`);
    process.exit(r.status || 1);
  }
}

const packs = path.join(repo, '.packs');
rmSync(packs, { recursive: true, force: true });
mkdirSync(packs);
console.log(`packing ${from}/packages/* into .packs/`);
run('pnpm', ['-r', '--filter', './packages/*', 'pack', '--pack-destination', packs], from);

const byName = packNames(readdirSync(packs), packs);
console.log(`${Object.keys(byName).length} packs`);

const pkgFile = path.join(repo, 'package.json');
const original = readFileSync(pkgFile, 'utf8');
let status = 1;
try {
  writeFileSync(pkgFile, JSON.stringify(pointAtPacks(JSON.parse(original), byName), null, 2) + '\n');
  status = spawnSync('npm', ['install', '--no-audit', '--no-fund', ...npmExtra], { cwd: repo, stdio: 'inherit' }).status ?? 1;
} finally {
  writeFileSync(pkgFile, original);
}
if (status !== 0) console.error(`npm install failed (exit ${status}); package.json is back as it was`);
else console.log('installed from the packs; package.json is back as it was');
process.exit(status);
