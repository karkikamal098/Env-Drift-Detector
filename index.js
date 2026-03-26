#!/usr/bin/env node

import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const VERSION = '0.1.0';

const RESET  = '\x1b[0m';
const RED    = '\x1b[31m';
const YELLOW = '\x1b[33m';
const PURPLE = '\x1b[35m';
const GREEN  = '\x1b[32m';
const GRAY   = '\x1b[90m';
const BOLD   = '\x1b[1m';

function color(c, text) { return `${c}${text}${RESET}`; }

function parseEnv(text) {
  const map = new Map();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key) map.set(key, val);
  }
  return map;
}

function readFile(filePath) {
  const abs = resolve(process.cwd(), filePath);
  if (!existsSync(abs)) {
    console.error(color(RED, `  error: file not found: ${filePath}`));
    process.exit(2);
  }
  return readFileSync(abs, 'utf8');
}

function diff(example, target) {
  const missing       = [...example.keys()].filter(k => !target.has(k));
  const empty         = [...target.entries()]
                          .filter(([k, v]) => example.has(k) && v === '')
                          .map(([k]) => k);
  const undocumented  = [...target.keys()].filter(k => !example.has(k));
  const matching      = [...example.keys()].filter(k => target.has(k) && target.get(k) !== '');
  return { missing, empty, undocumented, matching };
}

function printResult(label, result, strict) {
  const { missing, empty, undocumented, matching } = result;
  const hasIssues = missing.length || empty.length || undocumented.length;

  console.log('');
  console.log(color(BOLD, `  → ${label}`));

  if (missing.length) {
    console.log(color(RED, `  ✗  MISSING (${missing.length})`));
    for (const k of missing) console.log(color(GRAY, `       ${k}`));
  }

  if (empty.length) {
    console.log(color(YELLOW, `  ⚠  EMPTY (${empty.length})`));
    for (const k of empty) console.log(color(GRAY, `       ${k}  ${color(GRAY, '(set but blank)')}`));
  }

  if (undocumented.length) {
    console.log(color(PURPLE, `  ~  UNDOCUMENTED (${undocumented.length})`));
    for (const k of undocumented) console.log(color(GRAY, `       ${k}  ${color(GRAY, '(in env, not in .env.example)')}`));
  }

  if (!hasIssues) {
    console.log(color(GREEN, `  ✓  all ${matching.length} keys present and set`));
  } else {
    console.log(color(GREEN, `  ✓  ${matching.length} keys match`));
  }

  return hasIssues ? (strict || missing.length > 0 ? 1 : 0) : 0;
}

function help() {
  console.log(`
${color(BOLD, `envdiff v${VERSION}`)}  —  detect .env drift before it breaks deploys

${color(BOLD, 'usage:')}
  envdiff [options]

${color(BOLD, 'options:')}
  --example  <file>     source of truth  (default: .env.example)
  --env      <file>     env to check     (default: .env)
  --against  <file...>  additional envs to compare (repeatable)
  --strict              exit 1 on ANY issue (not just missing keys)
  --version             print version
  --help                show this help

${color(BOLD, 'examples:')}
  envdiff
  envdiff --env .env.local --against .env.staging .env.production
  envdiff --strict

${color(BOLD, 'ci usage:')}
  add to your pipeline — exits 1 when keys are missing, 0 when clean

  ${color(GRAY, '# GitHub Actions')}
  ${color(GREEN, '- run: npx envdiff --env .env.ci --strict')}

${color(BOLD, 'exit codes:')}
  0  all good
  1  issues found (missing or, with --strict, any issue)
  2  file not found or bad arguments
`);
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) { help(); process.exit(0); }
  if (args.includes('--version') || args.includes('-v')) { console.log(VERSION); process.exit(0); }

  const get = (flag) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : null;
  };

  const getAll = (flag) => {
    const results = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === flag && args[i + 1] && !args[i + 1].startsWith('--')) {
        let j = i + 1;
        while (j < args.length && !args[j].startsWith('--')) {
          results.push(args[j++]);
        }
      }
    }
    return results;
  };

  const strict       = args.includes('--strict');
  const examplePath  = get('--example') || '.env.example';
  const envPath      = get('--env')     || '.env';
  const againstPaths = getAll('--against');

  console.log('');
  console.log(color(BOLD, `  envdiff v${VERSION}`));
  console.log(color(GRAY, `  source of truth: ${examplePath}`));

  const exampleText = readFile(examplePath);
  const example     = parseEnv(exampleText);

  if (example.size === 0) {
    console.log(color(YELLOW, `  ⚠  ${examplePath} is empty or has no keys`));
    process.exit(0);
  }

  const targets = [envPath, ...againstPaths];
  let exitCode   = 0;

  for (const target of targets) {
    const text   = readFile(target);
    const parsed = parseEnv(text);
    const result = diff(example, parsed);
    const code   = printResult(target, result, strict);
    if (code > exitCode) exitCode = code;
  }

  console.log('');
  if (exitCode === 0) {
    console.log(color(GREEN, `  all environments are in sync\n`));
  } else {
    console.log(color(RED, `  issues found — fix before deploying\n`));
    if (!strict) console.log(color(GRAY, `  tip: use --strict to also fail on empty/undocumented keys\n`));
  }

  process.exit(exitCode);
}

main();