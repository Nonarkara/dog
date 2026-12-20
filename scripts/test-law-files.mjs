// The law must exist where every agent's pointer file says it is.
// Fails if a pointer names a missing .md file, or the vendored guide drifted from its recorded hash.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const POINTERS = ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.cursor/rules/non-slop.mdc', '.windsurf/rules/non-slop.md',
  '.github/copilot-instructions.md', '.non-slop/AGENTS.md', 'docs/design/SLOP-BINDING.md'];
const fail = [];

for (const file of POINTERS) {
  if (!existsSync(file)) { fail.push(`${file}: pointer file missing`); continue; }
  const text = readFileSync(file, 'utf8');
  const refs = new Set([...text.matchAll(/`([^`\s]+\.md)`|\]\(([^)\s#]+\.md)\)/g)].map((m) => m[1] || m[2]));
  for (const ref of refs) {
    if (ref.startsWith('/') || ref.includes('://')) continue; // workspace paths outside the repo
    if (!existsSync(join(dirname(file), ref)) && !existsSync(ref)) fail.push(`${file}: names ${ref}, which does not exist`);
  }
}

const binding = existsSync('docs/design/SLOP-BINDING.md') ? readFileSync('docs/design/SLOP-BINDING.md', 'utf8') : '';
const want = binding.match(/Guide SHA-256: ([0-9a-f]{64})/)?.[1];
if (!want) fail.push('docs/design/SLOP-BINDING.md: no "Guide SHA-256:" line');
else if (!existsSync('docs/design/SLOP-FIELD-GUIDE.md')) fail.push('docs/design/SLOP-FIELD-GUIDE.md missing');
else {
  const got = createHash('sha256').update(readFileSync('docs/design/SLOP-FIELD-GUIDE.md')).digest('hex');
  if (got !== want) fail.push(`docs/design/SLOP-FIELD-GUIDE.md: sha256 ${got} differs from the binding's ${want}`);
}

// The dog's memory of the owner's days stays on the device: nothing the server or the cloud save touches may know about it.
const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => walk(join(p, f))) : [p]);
const FENCED = [...(existsSync('worker') ? walk('worker') : []), 'src/utils/cloud.ts', 'src/utils/careLog.ts'];
for (const file of FENCED) if (existsSync(file) && /rhythm/i.test(readFileSync(file, 'utf8'))) fail.push(`${file}: mentions rhythm, which must never leave the device`);

if (fail.length) { console.error(`law files: ${fail.length} problem(s)\n  ${fail.join('\n  ')}`); process.exit(1); }
console.log(`law files: ${POINTERS.length} pointer files resolve, guide hash matches`);
