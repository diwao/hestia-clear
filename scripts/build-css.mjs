import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = 'assets/css/main.css';
const output = path.join(root, 'assets/css/hestia.css');
const check = process.argv.includes('--check');

// Use the same PostCSS configuration and locked dependencies as css:watch.
// Capture stdout so checking never mutates the committed stylesheet.
const cli = path.join(root, 'node_modules/postcss-cli/index.js');
const result = spawnSync(process.execPath, [cli, source, '--no-map'], {
  cwd: root,
  env: { ...process.env, NODE_ENV: 'production' },
  maxBuffer: 8 * 1024 * 1024,
});
if (result.stderr?.length) process.stderr.write(result.stderr);
if (result.error || result.status !== 0 || !result.stdout?.length) {
  throw new Error('CSS generation failed', { cause: result.error });
}
if (check) {
  if (!existsSync(output) || !readFileSync(output).equals(result.stdout)) {
    console.error('Generated CSS is missing or stale. Run npm run css:build and commit assets/css/hestia.css.');
    process.exitCode = 1;
  } else {
    console.log('Generated CSS matches the committed stylesheet.');
  }
} else {
  writeFileSync(output, result.stdout);
  console.log('Generated assets/css/hestia.css (%d bytes).', result.stdout.length);
}
