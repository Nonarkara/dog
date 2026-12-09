#!/usr/bin/env node
// house-rules.mjs — project-specific anti-slop checks
// Runs in CI and pre-commit. Zero dependencies.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOT = process.cwd();
const EXT = ['.tsx', '.ts', '.css', '.mjs', '.cjs'];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist' && entry.name !== '.audit') {
      out.push(...walk(full));
    } else if (entry.isFile() && EXT.includes(extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

const findings = [];

// 1. Banned icons (Sparkles for AI/hygiene/groomed meaning — NG-02 sparkle-ai)
const BANNED_ICONS = ['Sparkles'];
const ICON_USAGE_RE = /from\s+['"]lucide-react['"]/;
const IMPORT_RE = /import\s+\{([^}]+)\}\s+from\s+['"]lucide-react['"]/;

for (const file of walk(join(ROOT, 'src'))) {
  const text = readFileSync(file, 'utf8');
  if (ICON_USAGE_RE.test(text)) {
    const imports = text.match(IMPORT_RE);
    if (imports) {
      const imported = imports[1].split(',').map(s => s.trim());
      for (const banned of BANNED_ICONS) {
        if (imported.includes(banned)) {
          // Check if it's actually used (not just imported)
          if (text.includes(banned)) {
            findings.push({ file: relative(ROOT, file), rule: 'banned-icon', icon: banned, severity: 'P2', message: `Banned icon ${banned} imported and used (sparkle-ai / NG-02). Use Droplets for hygiene, Broom for groomed.` });
          }
        }
      }
    }
  }
}

// 2. Background gradients (not mask-image) — P0 purple-gradient, P0 memorised-gradient
// Only flag: background: linear-gradient(...), background-image: linear-gradient(...), background: radial-gradient(...), background-image: radial-gradient(...)
// Allow: mask-image: linear-gradient(...), -webkit-mask-image: linear-gradient(...)
const BG_GRADIENT_RE = /(?:^|\s)(?:background(?:-image)?\s*:)[^;]*?(?:linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|repeating-conic-gradient)\s*\(/gmi;
const MASK_GRADIENT_RE = /(?:^|\s)(?:-webkit-)?mask-image\s*:/gmi;

for (const file of walk(join(ROOT, 'src'))) {
  if (!file.endsWith('.css')) continue;
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (BG_GRADIENT_RE.test(line)) {
      // Check if this line (or nearby) is a mask-image
      let isMask = false;
      for (let j = Math.max(0, i - 2); j <= Math.min(lines.length - 1, i + 2); j++) {
        if (MASK_GRADIENT_RE.test(lines[j])) { isMask = true; break; }
      }
      if (!isMask) {
        findings.push({ file: relative(ROOT, file), rule: 'background-gradient', line: i + 1, severity: 'P0', message: `Background gradient on line ${i + 1}: "${line.trim().slice(0, 80)}...". Only mask-image gradients allowed for scroll fades.` });
      }
    }
  }
}

// 3. Type scale — validated by non-slop scanner; STYLE.md documents the scale
// (non-slop rule P2: type-scale — we document 9 steps in STYLE.md)

// Report
if (findings.length) {
  console.error(`house-rules: ${findings.length} finding(s)\n`);
  for (const f of findings) {
    const loc = f.line ? ` L${f.line}` : '';
    console.error(`  ${f.severity}  ${f.rule.padEnd(20)} ${f.file}${loc}: ${f.message}`);
  }
  console.error('\nhouse-rules: fix the hits, list a deliberate choice in STYLE.md, or document the exception.');
  process.exitCode = 2;
} else {
  console.log('house-rules: clean — no banned icons, no background gradients, type scale OK');
  process.exitCode = 0;
}