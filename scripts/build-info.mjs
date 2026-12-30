#!/usr/bin/env node
// Writes src/data/build-info.json (version · commit SHA · branch · build time) so the footer
// and the API status panel can show exactly which build is live. Runs before `npm run build`
// (npm prebuild) and can be run standalone: `node scripts/build-info.mjs`.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
function git(args) {
  try {
    return execSync(`git ${args}`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const sha = process.env.GITHUB_SHA || git('rev-parse HEAD') || 'unknown';
const branch = process.env.GITHUB_REF_NAME || git('rev-parse --abbrev-ref HEAD') || 'unknown';
const dirty = (() => {
  try {
    return git('status --porcelain').length > 0;
  } catch {
    return false;
  }
})();
const now = new Date();
const kst = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' KST';

const out = {
  version: pkg.version,
  sha,
  shortSha: sha === 'unknown' ? 'unknown' : sha.slice(0, 7),
  branch,
  dirty,
  builtAt: now.toISOString(),
  builtAtLabel: kst,
  repo: 'adeepcloud-svg/surgery-next',
  commitUrl: sha === 'unknown' ? null : `https://github.com/adeepcloud-svg/surgery-next/commit/${sha}`,
};
fs.writeFileSync(path.join(ROOT, 'src', 'data', 'build-info.json'), JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log(`[build-info] v${out.version} · ${out.shortSha} · ${out.branch}${out.dirty ? ' (dirty)' : ''} · ${kst}`);
