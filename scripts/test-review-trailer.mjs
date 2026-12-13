// Builder is not auditor. Every commit in BASE..HEAD that touches the design surface needs a trailer
//   Design-Review: <reviewer> <PASS|REVISE> <evidence path or URL>
// from someone other than the commit's Agent (or, without Agent, its first Co-Authored-By name).
// Warns until ENFORCE_FROM, then fails. The date is recorded in docs/design/SLOP-BINDING.md.
import { execFileSync } from 'node:child_process';

const ENFORCE_FROM = '2026-12-23';
const BASE = process.env.DOG_BASELINE_REF || 'origin/main';
const DESIGN = /^(?:src\/.+\.css$|src\/(?:App|main)\.tsx$|src\/components\/|index\.html$)/;
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function validEvidence(ref) {
  if (/^https:\/\/[^/]+\//i.test(ref)) return true;
  const path = ref.split('#', 1)[0];
  if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(path) || path.split('/').includes('..')) return false;
  try { return git('cat-file', '-t', `HEAD:${path}`) === 'blob'; }
  catch { return false; }
}

// A review happens after the work exists, so a Design-Review trailer covers its own commit and every
// earlier one in the range (`git commit --allow-empty` by the reviewer is the usual carrier).
const problems = [];
let reviewed = null; // newest-first walk: the latest review seen so far covers what comes before it
for (const sha of git('rev-list', '--no-merges', `${BASE}..HEAD`).split('\n').filter(Boolean)) {
  const own = git('show', '-s', '--format=%B', sha).match(/^Design-Review:\s*(\S+)\s+(PASS|REVISE)\s+(\S+)/im);
  if (own && !reviewed) reviewed = own;
  if (!git('diff-tree', '--no-commit-id', '--name-only', '-r', sha).split('\n').some((f) => DESIGN.test(f))) continue;
  const body = git('show', '-s', '--format=%B', sha);
  const author = (body.match(/^Agent:\s*(.+)$/im)?.[1] ?? body.match(/^Co-Authored-By:\s*([^<\n]+)/im)?.[1] ?? git('show', '-s', '--format=%an', sha)).trim();
  const review = reviewed;
  const subject = `${sha.slice(0, 7)} ${body.split('\n')[0].slice(0, 60)}`;
  if (!review) problems.push(`${subject}: no Design-Review trailer`);
  else if (review[2].toUpperCase() !== 'PASS') problems.push(`${subject}: independent review still requests revisions`);
  else if (!validEvidence(review[3])) problems.push(`${subject}: review evidence is missing`);
  else if (review[1].toLowerCase() === author.toLowerCase()) problems.push(`${subject}: reviewed by its own author (${author})`);
}

if (!problems.length) { console.log('review trailer: every design commit names an independent reviewer'); process.exit(0); }
// The pre-push hook only warns (work in progress is pushed to be reviewed); CI enforces.
const enforce = new Date().toISOString().slice(0, 10) >= ENFORCE_FROM && !process.env.DOG_TRAILER_WARN;
console[enforce ? 'error' : 'warn'](`review trailer${enforce ? '' : ` (warning until ${ENFORCE_FROM})`}:\n  ${problems.join('\n  ')}`);
process.exit(enforce ? 1 : 0);
