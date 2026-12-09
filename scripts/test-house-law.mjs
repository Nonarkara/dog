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
const SCOPE = /^(src\/.+\.(css|scss|ts|tsx|js|jsx)|public\/.+\.css|index\.html)$/;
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
  files = git('ls-files', 'src', 'public', 'index.html').split('\n').filter((f) => SCOPE.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
}

// Comments carry prose ("no rounded corners"), not styling: blank them, keeping line numbers.
const blank = (s) => s.replace(/[^\n]/g, ' ');
function strip(text, file) {
  text = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  // A // comment starts a line or follows whitespace or code punctuation; "a//b" and https:// stay.
  if (/\.(tsx?|jsx?)$/.test(file)) text = text.replace(/(^|[\s;{}(),])\/\/[^\n]*/gm, (m, p) => p + blank(m.slice(p.length)));
  return text;
}

// Tailwind classes only count inside className values and cn()/clsx()/twMerge() calls (any number of
// lines), so prose like "rounded corners" is not a hit. Each token keeps its index for the line number.
function balanced(text, i, open, close) {
  for (let depth = 0, j = i; j < text.length; j++) {
    if (text[j] === open) depth++;
    else if (text[j] === close && --depth === 0) return text.slice(i, j + 1);
  }
  return text.slice(i);
}
function classTokens(text) {
  const out = [];
  // Tokens inside string literals only (so a variable named `shadow` is not a class). Template
  // literals count with their ${...} blanked, and quoted strings inside those expressions count too.
  const take = (chunk, at) => {
    const runs = (body, off) => { for (const t of body.matchAll(/[\w:[\]\/.%#-]+/g)) out.push({ what: t[0].slice(t[0].lastIndexOf(':') + 1), index: at + off + t.index }); };
    for (const q of chunk.matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)) runs(q[1] ?? q[2], q.index + 1);
    for (const q of chunk.matchAll(/`([^`]*)`/g)) runs(q[1].replace(/\$\{[^}]*\}/g, (m) => ' '.repeat(m.length)), q.index + 1);
  };
  for (const m of text.matchAll(/class(?:Name)?=(?=["'{])/g)) {
    const at = m.index + m[0].length;
    take(text[at] === '{' ? balanced(text, at, '{', '}') : text.slice(at, text.indexOf(text[at], at + 1) + 1), at);
  }
  for (const m of text.matchAll(/\b(?:cn|clsx|classNames|twMerge|cva)\(/g)) take(balanced(text, m.index + m[0].length - 1, '(', ')'), m.index + m[0].length - 1);
  return [...new Map(out.map((c) => [c.index, c])).values()]; // cn() inside className is one token, not two
}
// Declarations anywhere in the text, CSS or a JS style object, values may span lines.
const decls = (text, prop) => [...text.matchAll(new RegExp(`(?<![\\w-])["']?(?:${prop})["']?\\s*:\\s*([^;}]+)`, 'g'))]
  .map((m) => ({ index: m.index, what: m[1].split(/,\s*[a-zA-Z-]+\s*:/)[0].replace(/,\s*$/, '').trim().replace(/^['"]|['"]$/g, '').replace(/\s+/g, ' ') }));
// Split a shadow list on commas that are not inside parentheses: every layer must be inset.
const layers = (v) => v.split(/,(?![^(]*\))/).map((x) => x.trim());
// Any gradient fill, wherever it is written (a property, a custom property, a style object), except a mask.
function gradients(text) {
  const out = [];
  for (const m of text.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/g)) {
    const before = text.slice(Math.max(0, m.index - 300), m.index);
    const prop = before.match(/([A-Za-z-]+)\s*:[^;:{}]*$/)?.[1] ?? '';
    if (!/^(-webkit-)?mask(-image)?$|^(Webkit)?[Mm]askImage$/.test(prop)) out.push({ index: m.index, what: `${prop || '?'}: ${m[0]}` });
  }
  return out;
}

const selectorOf = (t, i) => { const open = t.lastIndexOf('{', i); return t.slice(t.lastIndexOf('}', open) + 1, open); };
const BANNED_FACE = /\b(Roboto|Inter|Poppins|Montserrat|Open Sans|Lato|DM Sans|Space Grotesk|Geist|Plus Jakarta Sans|Manrope|Nunito|Outfit|Sora|Syne|Satoshi|Clash Display|Cabinet Grotesk|Sarabun)\b|Looped/;
const at = (re, text) => [...text.matchAll(re)].map((m) => ({ index: m.index, what: m[0] }));
const RULES = {
  'HL-radius': (t, cls) => [
    ...decls(t, 'border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius|border(?:Top|Bottom|Start|End)?(?:Left|Right|Start|End)?Radius')
      .filter((d) => !/^(0(px)?|50%|inherit)(\s*!important)?$/.test(d.what)),
    ...cls.filter((c) => /^rounded(-|$)/.test(c.what) && c.what !== 'rounded-none' && c.what !== 'rounded-full'),
  ],
  'HL-shadow': (t, cls) => [
    ...decls(t, 'box-shadow|boxShadow').filter((d) => d.what !== 'none' && !layers(d.what).every((l) => l.startsWith('inset')) && !/:focus/.test(selectorOf(t, d.index))), // focus rings are allowed
    ...decls(t, 'text-shadow|textShadow').filter((d) => d.what !== 'none'),
    ...at(/drop-shadow\(/g, t),
    ...cls.filter((c) => /^(drop-)?shadow(-|$)/.test(c.what) && c.what !== 'shadow-none'),
  ],
  'HL-gradient': (t, cls) => [
    ...gradients(t),
    ...decls(t, 'backdrop-filter|backdropFilter|-webkit-backdrop-filter|WebkitBackdropFilter').filter((d) => d.what !== 'none'),
    // non-slop-allow: glass -- the detector's own pattern for that tell, not styling
    ...cls.filter((c) => /^(bg-gradient|backdrop-blur)/.test(c.what) && !/-none$/.test(c.what)),
  ],
  'HL-font': (t) => decls(t, 'font-family|fontFamily|font').concat(at(/fonts\.googleapis[^"')]*/g, t))
    .filter((d) => BANNED_FACE.test(d.what)).map((d) => ({ index: d.index, what: d.what.match(BANNED_FACE)[0] })),
  'HL-size': (t, cls) => [
    ...decls(t, 'font-size|fontSize').filter((d) => !d.what.startsWith('var(--text-')),
    ...cls.filter((c) => /^text-(xs|sm|base|lg|[0-9]?xl|\[)/.test(c.what)),
  ],
  'HL-z': (t, cls) => [
    ...decls(t, 'z-index|zIndex').filter((d) => !d.what.startsWith('var(--z-') && d.what !== 'auto'),
    ...cls.filter((c) => /^-?z-(\d|\[)/.test(c.what)),
  ],
  'HL-emoji': (t, cls, file) => /\.(tsx?|jsx?)$/.test(file) ? at(PICTO, t)
    : decls(t, 'content').filter((d) => new RegExp(PICTO.source, 'u').test(d.what)),
  'HL-blue': (t) => at(/#3b82f6\b/gi, t),
};
// Colour emoji: anything shown as emoji by default, anything forced to emoji with U+FE0F, and the few
// marks phones draw in colour even without it. Text marks (arrows, triangles, the plain heart) stay:
// the house prefers a symbol to a sentence.
const PICTO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u2600-\u2603\u263A\u2764]/gu;
const SPARKLE = /\b(Sparkles?|Wand2?|WandSparkles|Bot)\b/;

const style = existsSync('STYLE.md') ? readFileSync('STYLE.md', 'utf8') : '';
const allow = (style.match(/```house-law-allow\n([\s\S]*?)```/)?.[1] ?? '').split('\n')
  .map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 3).map(([rule, path]) => `${rule} ${path}`);

const hits = [];
for (const [file, raw] of files) {
  const text = strip(raw, file);
  const lineOf = (i) => text.slice(0, i).split('\n').length;
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) {
    const bad = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter((n) => SPARKLE.test(n));
    if (bad.length) hits.push({ rule: 'HL-sparkle', file, line: lineOf(m.index), what: bad.join(', ') });
  }
  for (const m of text.matchAll(/import\s*\*\s*as\s+(\w+)\s+from\s*['"]lucide-react['"]/g))
    for (const u of text.matchAll(new RegExp(`\\b${m[1]}\\.(\\w+)`, 'g'))) if (SPARKLE.test(u[1])) hits.push({ rule: 'HL-sparkle', file, line: lineOf(u.index), what: u[0] });
  for (const m of text.matchAll(/from\s*['"]lucide-react\/[^'"]*?(sparkle|wand|bot)[^'"]*['"]/gi)) hits.push({ rule: 'HL-sparkle', file, line: lineOf(m.index), what: m[0] });
  const cls = /\.(tsx|jsx)$/.test(file) ? classTokens(text) : [];
  for (const [rule, test] of Object.entries(RULES)) for (const h of test(text, cls, file)) hits.push({ rule, file, line: lineOf(h.index), what: h.what });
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
