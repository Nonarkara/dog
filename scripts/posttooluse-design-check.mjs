#!/usr/bin/env node
// PostToolUse hook for automatic design checks
// Called by agent harness after file edits
import { readFileSync } from 'node:fs';

let input = '';
try { input = readFileSync(0, 'utf8'); } catch {}
if (!input) process.exit(0);

let file;
try {
  const j = JSON.parse(input);
  file = j.tool_input?.file_path || j.tool_input?.path;
} catch {
  process.exit(0);
}

if (!file || !['.tsx', '.ts', '.css', '.mjs', '.cjs'].some(ext => file.endsWith(ext))) {
  process.exit(0);
}

// Run non-slop scan on the single file (fast)
import { spawnSync } from 'node:child_process';
const result = spawnSync('node', ['.non-slop/bin/non-slop.mjs', 'scan', file, '--min=P1'], {
  cwd: process.cwd(),
  stdio: ['ignore', 'pipe', 'pipe'],
  encoding: 'utf8'
});

if (result.status === 2) {
  console.error('\n⚠ non-slop: design findings in', file);
  console.error(result.stdout);
  console.error('Fix the hits, list a deliberate choice in STYLE.md, or skip with --no-verify.\n');
  process.exit(2);
}