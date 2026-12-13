import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const checker = fileURLToPath(new URL('./test-review-trailer.mjs', import.meta.url));
const cwd = mkdtempSync(join(tmpdir(), 'tdc-review-'));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
function commit(message) {
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '--quiet', '--allow-empty', '-m', message);
}

function check(base, date, code, text) {
  const clock = `data:text/javascript,globalThis.Date=class extends Date{constructor(){super('${date}T12:00:00Z')}}`;
  const env = { ...process.env, DOG_BASELINE_REF: base };
  delete env.DOG_TRAILER_WARN;
  const run = spawnSync(process.execPath, ['--import', clock, checker], { cwd, env, encoding: 'utf8' });
  assert.equal(run.status, code, run.stdout + run.stderr);
  assert.match(run.stdout + run.stderr, text);
}

try {
  git('init', '--quiet', '-b', 'main');
  commit('Base');
  const base = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', base);
  git('switch', '-c', 'candidate');
  mkdirSync(join(cwd, 'src'));
  writeFileSync(join(cwd, 'src', 'App.tsx'), 'export const revised = true;');
  git('add', 'src/App.tsx');
  commit('Design edit\n\nAgent: builder');
  check('origin/main', '2026-12-22', 0, /warning until/);
  check(base, '2026-12-23', 1, /no Design-Review/);
  writeFileSync(join(cwd, 'review.md'), 'Receipt');
  git('add', 'review.md');
  commit('Self review\n\nDesign-Review: builder PASS review.md');
  check('origin/main', '2026-12-23', 1, /its own author/);
  commit('Revision requested\n\nDesign-Review: reviewer REVISE review.md');
  check(base, '2026-12-23', 1, /requests revisions/);
  commit('Missing receipt\n\nDesign-Review: reviewer PASS missing.md');
  check(base, '2026-12-23', 1, /evidence is missing/);
  commit('Verified edit\n\nDesign-Review: reviewer PASS review.md');
  for (const range of [base, 'origin/main']) check(range, '2026-12-23', 0, /independent reviewer/);
} finally { rmSync(cwd, { recursive: true, force: true }); }
console.log('Review enforcement: PR and main ranges, App-only edits, warning date, independence and final PASS verified.');
