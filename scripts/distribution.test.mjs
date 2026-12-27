import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const executable = process.platform === 'win32' ? 'hugo.exe' : 'hugo';
const hugo = process.env.PATH.split(path.delimiter)
  .map(directory => path.resolve(directory, executable))
  .find(candidate => existsSync(candidate));
assert.ok(hugo, 'Hugo must be installed to run the distribution tests');

test('A fresh Hugo site builds the distributed theme with no Node tools or source CSS', () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'hestia-distribution-'));
  try {
    const project = path.join(temporary, 'consumer');
    const theme = path.join(project, 'themes/hestia-clear');
    const emptyPath = path.join(temporary, 'empty-path');
    mkdirSync(theme, { recursive: true });
    mkdirSync(emptyPath);
    for (const entry of ['assets', 'layouts', 'static', 'archetypes', 'theme.toml']) {
      cpSync(path.join(root, entry), path.join(theme, entry), { recursive: true });
    }
    // The original Tailwind source is not needed to render a consuming site.
    rmSync(path.join(theme, 'assets/css/main.css'));
    mkdirSync(path.join(project, 'content/posts'), { recursive: true });
    mkdirSync(path.join(project, 'assets/css'), { recursive: true });
    writeFileSync(path.join(project, 'hugo.toml'), `baseURL = "https://example.invalid/blog/"
title = "Clean install"
theme = "hestia-clear"
defaultContentLanguage = "en"
[pagination]
pagerSize = 1
[params]
description = "Distribution smoke test"
[markup.highlight]
noClasses = false
`);
    writeFileSync(path.join(project, 'assets/css/custom.css'), 'body { --distribution-probe: 1; }\n');
    writeFileSync(path.join(project, 'content/posts/first.md'), '+++\ntitle = "First"\ndate = 2020-01-01\ntags = ["sample"]\n+++\n\n## Heading\n\n| One | Two |\n| --- | --- |\n| A | B |\n\nUse `hugo` to build.\n');
    writeFileSync(path.join(project, 'content/posts/second.md'), '+++\ntitle = "Second"\ndate = 2020-01-02\ntags = ["sample"]\n+++\n\nSecond article.\n');
    for (const production of [false, true]) {
      const destination = path.join(temporary, production ? 'production' : 'development');
      const result = spawnSync(hugo, [
        '--source', project, '--cacheDir', path.join(temporary, 'cache'),
        '--destination', destination, '--environment', production ? 'production' : 'development',
        ...(production ? ['--gc', '--minify'] : []),
      ], { cwd: project, encoding: 'utf8', env: { ...process.env, PATH: emptyPath } });
      assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
      for (const page of ['index.html', 'posts/first/index.html', 'posts/second/index.html', 'tags/sample/index.html', '404.html']) {
        const html = readFileSync(path.join(destination, page), 'utf8');
        assert.doesNotMatch(html, /\/css\/main(?:\.|\/)/, 'Tailwind source must not be served');
        const css = html.match(/href\s*=\s*["']?(\/blog\/css\/hestia(?:\.min\.[a-f0-9]+)?\.css)(?:["'\s>])/);
        const custom = html.match(/href\s*=\s*["']?(\/blog\/css\/custom(?:\.min\.[a-f0-9]+)?\.css)(?:["'\s>])/);
        assert.ok(css, `Missing precompiled CSS in ${page}`);
        assert.ok(custom, `Missing optional custom CSS in ${page}`);
        assert.ok(html.indexOf(css[1]) < html.indexOf(custom[1]));
        const compiled = readFileSync(path.join(destination, css[1].replace('/blog/', '')));
        const customContent = readFileSync(path.join(destination, custom[1].replace('/blog/', '')), 'utf8');
        assert.match(compiled.toString(), /\.post-content/);
        assert.match(customContent, /--distribution-probe/);
        if (production) {
          const digest = createHash('sha384').update(compiled).digest('base64');
          assert.ok(html.includes(`sha384-${digest}`), 'Fingerprint integrity must match the published CSS');
        } else {
          assert.deepEqual(compiled, readFileSync(path.join(root, 'assets/css/hestia.css')));
        }
      }
      assert.ok(existsSync(path.join(destination, 'page/2/index.html')), 'Pagination must render');
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
