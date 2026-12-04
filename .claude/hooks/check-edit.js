#!/usr/bin/env node
// PostToolUse hook: after Claude edits a file, run the matching check.
//   backend (src/, tests/, prisma/) -> Jest tests related to that file
//   frontend/src                    -> ESLint on that file
// Exit code 2 sends the failure output back to Claude so it fixes it before moving on.

const { spawnSync } = require('child_process');
const path = require('path');

let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let filePath;
  try {
    filePath = JSON.parse(raw)?.tool_input?.file_path;
  } catch {
    process.exit(0);
  }
  if (!filePath) process.exit(0);

  const root = path.resolve(__dirname, '..', '..');
  const rel = path.relative(root, path.resolve(filePath)).split(path.sep).join('/');
  if (rel.startsWith('..')) process.exit(0);

  let cmd;
  let args;
  let cwd = root;

  if (/^frontend\/src\/.*\.(js|jsx)$/.test(rel)) {
    cmd = 'npx';
    args = ['eslint', rel.replace(/^frontend\//, '')];
    cwd = path.join(root, 'frontend');
  } else if (/^(src|tests|prisma|scripts)\/.*\.js$/.test(rel)) {
    cmd = 'npx';
    args = ['jest', '--findRelatedTests', rel, '--passWithNoTests', '--forceExit'];
  } else {
    process.exit(0);
  }

  const res = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: true, timeout: 170000 });
  if (res.status === 0) process.exit(0);

  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n').slice(-60).join('\n');
  process.stderr.write(`Check failed after editing ${rel} (${cmd} ${args.join(' ')}):\n${out}\n`);
  process.exit(2);
});
