// House law, checked by machine. Absolute rules: a hit fails, unless the owner listed it in the
// `house-law-allow` block of STYLE.md as `RULE path reason`.
//   node scripts/test-house-law.mjs            every tracked file in scope
//   node scripts/test-house-law.mjs --staged   staged content only (pre-commit)
//   node scripts/test-house-law.mjs --hook     one file named by a Claude Code hook on stdin; exit 2
//   --verbose                                  list report-mode hits line by line
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';

const args = new Set(process.argv.slice(2));
const mode = args.has('--hook') ? 'hook' : args.has('--staged') ? 'staged' : 'all';
const SCOPE = /^(src\/.+\.(css|ts|tsx)|index\.html)$/;
// ponytail: report mode until Phase 4 introduces --text-* and --z-* tokens; then move them out of this set.
const REPORT_ONLY = new Set(['HL-size', 'HL-z']);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
const root = git('rev-parse', '--show-toplevel').trim();
process.chdir(root);

let files;
if (mode === 'hook') {
  let path;
  try { path = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path; } catch { process.exit(0); }
  if (!path) process.exit(0);
  path = relative(root, path);
  files = SCOPE.test(path) && existsSync(path) ? [[path, readFileSync(path, 'utf8')]] : [];
} else if (mode === 'staged') {
  files = git('diff', '--cached', '--name-only', '--diff-filter=ACMR').split('\n').filter((f) => SCOPE.test(f))
    .map((f) => [f, git('show', `:${f}`)]);
} else {
  files = git('ls-files', 'src', 'index.html').split('\n').filter((f) => SCOPE.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
}

// Comments carry prose ("no rounded corners"), not styling: blank them, keeping line numbers.
const blank = (s) => s.replace(/[^\n]/g, ' ');
function strip(text, file) {
  text = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  if (/\.tsx?$/.test(file)) text = text.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p) => p + blank(m.slice(p.length)));
  return text;
}

// Tailwind classes only count inside className strings, so prose like "rounded corners" is not a hit.
function classTokens(line) {
  const out = [];
  for (const m of line.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\}|\{"([^"]*)"\})/g)) {
    for (const t of (m[1] ?? m[2] ?? m[3] ?? m[4]).split(/\s+/)) if (t) out.push(t.slice(t.lastIndexOf(':') + 1));
  }
  return out;
}
const decls = (line, prop) => [...line.matchAll(new RegExp(`(?:${prop})\\s*:\\s*([^;}\\n]+)`, 'g'))]
  .map((m) => m[1].replace(/,\s*$/, '').split(/,\s*[a-zA-Z-]+\s*:/)[0].trim().replace(/^['"]|['"]$/g, ''));

const BANNED_FACE = /\b(Roboto|Inter|Poppins|Montserrat|Open Sans|Lato|DM Sans|Space Grotesk|Geist|Plus Jakarta Sans|Manrope|Nunito|Outfit|Sora|Syne|Satoshi|Clash Display|Cabinet Grotesk|Sarabun)\b|Looped/;
const RULES = {
  'HL-radius': (l, cls) => [
    ...decls(l, 'border(?:-(?:top|bottom)-(?:left|right))?-radius|border(?:Top|Bottom)?(?:Left|Right)?Radius')
      .filter((v) => !/^(0(px)?|50%)(\s*!important)?$/.test(v)),
    ...cls.filter((t) => /^rounded(-|$)/.test(t) && t !== 'rounded-none' && t !== 'rounded-full'),
  ],
  'HL-shadow': (l, cls) => [
    ...decls(l, 'box-shadow|boxShadow').filter((v) => v !== 'none' && !v.startsWith('inset')),
    ...decls(l, 'text-shadow|textShadow').filter((v) => v !== 'none'),
    ...(l.match(/drop-shadow\(/g) ?? []),
    ...cls.filter((t) => /^(drop-)?shadow(-|$)/.test(t) && t !== 'shadow-none'),
  ],
  'HL-gradient': (l, cls) => [
    ...decls(l, 'background(?:-image)?|backgroundImage').filter((v) => /gradient\(/.test(v)),
    ...decls(l, 'backdrop-filter|backdropFilter|-webkit-backdrop-filter').filter((v) => v !== 'none'),
    // non-slop-allow: glass -- the detector's own pattern for that tell, not styling
    ...cls.filter((t) => /^(bg-gradient|backdrop-blur)/.test(t)),
  ],
  'HL-font': (l) => (/font-family|fontFamily|fonts\.googleapis|@import/.test(l) && BANNED_FACE.test(l) ? [l.match(BANNED_FACE)[0]] : []),
  'HL-size': (l, cls) => [
    ...decls(l, 'font-size|fontSize').filter((v) => !v.startsWith('var(--text-')),
    ...cls.filter((t) => /^text-(xs|sm|base|lg|[0-9]?xl|\[)/.test(t)),
  ],
  'HL-z': (l, cls) => [
    ...decls(l, 'z-index|zIndex').filter((v) => !v.startsWith('var(--z-') && v !== 'auto'),
    ...cls.filter((t) => /^-?z-(\d|\[)/.test(t)),
  ],
  'HL-emoji': (l, cls, file) => (file.endsWith('.tsx') ? l.match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}️/gu) ?? [] : []),
  'HL-blue': (l) => l.match(/#3b82f6\b/gi) ?? [],
};
const SPARKLE = /\b(Sparkles?|Wand2?|WandSparkles|Bot)\b/;

const style = existsSync('STYLE.md') ? readFileSync('STYLE.md', 'utf8') : '';
const allow = (style.match(/```house-law-allow\n([\s\S]*?)```/)?.[1] ?? '').split('\n')
  .map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 3).map(([rule, path]) => `${rule} ${path}`);

const hits = [];
for (const [file, raw] of files) {
  const text = strip(raw, file);
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) {
    const bad = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter((n) => SPARKLE.test(n));
    if (bad.length) hits.push({ rule: 'HL-sparkle', file, line: text.slice(0, m.index).split('\n').length, what: bad.join(', ') });
  }
  text.split('\n').forEach((l, i) => {
    const cls = file.endsWith('.tsx') ? classTokens(l) : [];
    for (const [rule, test] of Object.entries(RULES)) for (const what of test(l, cls, file)) hits.push({ rule, file, line: i + 1, what });
  });
}

const failing = hits.filter((h) => !REPORT_ONLY.has(h.rule) && !allow.includes(`${h.rule} ${h.file}`));
const reported = hits.filter((h) => REPORT_ONLY.has(h.rule));
const fmt = (h) => `${h.file}:${h.line}  ${h.rule}  ${String(h.what).slice(0, 60)}`;

if (mode === 'hook') {
  if (!failing.length) process.exit(0);
  console.error(`house law: ${failing.length} hit(s) in the file you just edited\n  ${failing.map(fmt).join('\n  ')}\n` +
    'Fix it, or ask the owner to list a deliberate choice in STYLE.md (house-law-allow). See docs/design/SLOP-BINDING.md.');
  process.exit(2);
}
const count = (list) => Object.entries(list.reduce((c, h) => ((c[h.rule] = (c[h.rule] || 0) + 1), c), {})).map(([r, n]) => `${r} ${n}`).join(', ');
if (reported.length) {
  console.log(`house law, report mode (not failing yet): ${count(reported)}`);
  if (args.has('--verbose')) console.log(`  ${reported.map(fmt).join('\n  ')}`);
}
if (failing.length) {
  console.error(`house law: ${failing.length} hit(s): ${count(failing)}\n  ${failing.map(fmt).join('\n  ')}`);
  process.exit(1);
}
console.log(`house law: ${files.length} file(s) clean`);
