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
    for (const entry of ['assets', 'layouts', 'i18n', 'static', 'archetypes', 'theme.toml', 'hugo.toml']) {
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
    writeFileSync(path.join(project, 'content/posts/first.md'), '+++\ntitle = "First"\ndate = 2020-01-01\ntags = ["zebra", "sample"]\ncategories = ["shared", "solo"]\n+++\n\n## Heading\n\n| One | Two |\n| --- | --- |\n| A | B |\n\nUse `hugo` to build.\n');
    writeFileSync(path.join(project, 'content/posts/second.md'), '+++\ntitle = "Second"\ndate = 2020-01-02\ntags = ["sample", "apple"]\ncategories = ["shared"]\n+++\n\nSecond article.\n');
    writeFileSync(path.join(project, 'content/posts/untagged.md'), '+++\ntitle = "Untagged"\ndate = 2019-01-01\n+++\n\nNo taxonomies.\n');
    for (const production of [false, true]) {
      const destination = path.join(temporary, production ? 'production' : 'development');
      const result = spawnSync(hugo, [
        '--source', project, '--cacheDir', path.join(temporary, 'cache'),
        '--destination', destination, '--environment', production ? 'production' : 'development',
        ...(production ? ['--gc', '--minify'] : []),
      ], { cwd: project, encoding: 'utf8', env: { ...process.env, PATH: emptyPath } });
      assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
      for (const page of ['index.html', 'posts/first/index.html', 'posts/second/index.html', 'tags/sample/index.html', 'tags/index.html', 'categories/index.html', 'categories/shared/index.html', 'posts/untagged/index.html', '404.html']) {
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
      const readPage = name => readFileSync(path.join(destination, name), 'utf8');
      const home = readPage('index.html');
      const categoryList = readPage('categories/index.html');
      const tagList = readPage('tags/index.html');
      const first = readPage('posts/first/index.html');
      const noTerms = readPage('posts/untagged/index.html');
      const filtered = readPage('categories/shared/index.html');
      assert.match(home, /class=["']?site-nav/);
      assert.match(home, /href=["']?\/blog\/categories\//);
      assert.match(home, /href=["']?\/blog\/tags\//);
      assert.match(home, /class=["']?post-meta/);
      assert.match(first, /href=["']?\/blog\/categories\/shared\/["']?[^>]*>Shared/);
      assert.match(first, /href=["']?\/blog\/tags\/sample\/["']?[^>]*>#Sample/);
      assert.doesNotMatch(noTerms, /class=["']?post-meta(?:["'\s>])/);
      assert.match(categoryList, /taxonomy-list__count["']?[^>]*>2</);
      assert.ok(categoryList.indexOf('/blog/categories/shared/') < categoryList.indexOf('/blog/categories/solo/'), 'Categories sorted by count');
      assert.ok(tagList.indexOf('/blog/tags/apple/') < tagList.indexOf('/blog/tags/sample/'));
      assert.ok(tagList.indexOf('/blog/tags/sample/') < tagList.indexOf('/blog/tags/zebra/'), 'Tags sorted alphabetically');
      assert.match(filtered, /Category: Shared/);
      assert.match(filtered, /Second/);
      assert.doesNotMatch(filtered, /Untagged/);
      assert.ok(existsSync(path.join(destination, 'categories/shared/page/2/index.html')), 'Category pagination must render');
      assert.ok(existsSync(path.join(destination, 'page/2/index.html')), 'Pagination must render');
    }

    const config = path.join(project, 'hugo.toml');
    const originalConfig = readFileSync(config, 'utf8');
    for (const [name, settings] of [
      ['japanese', originalConfig.replace('defaultContentLanguage = "en"', 'defaultContentLanguage = "ja"')],
      ['disabled', originalConfig.replace('[pagination]', 'disableKinds = ["taxonomy", "term"]\n[pagination]')],
      ['noTaxonomy', originalConfig.replace('[pagination]', 'disableKinds = ["taxonomy"]\n[pagination]')],
      ['noTerm', originalConfig.replace('[pagination]', 'disableKinds = ["term"]\n[pagination]')],
    ]) {
      writeFileSync(config, settings);
      const destination = path.join(temporary, name);
      const result = spawnSync(hugo, ['--source', project, '--destination', destination,
        '--cacheDir', path.join(temporary, 'cache'), '--environment', 'development'],
        { cwd: project, encoding: 'utf8', env: { ...process.env, PATH: emptyPath } });
      assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
      const home = readFileSync(path.join(destination, 'index.html'), 'utf8');
      if (name === 'japanese') {
        assert.match(home, /最近の投稿/);
        assert.match(home, /メインナビゲーション/);
        assert.match(readFileSync(path.join(destination, 'tags/index.html'), 'utf8'), /タグ/);
      } else if (name === 'disabled') {
        assert.doesNotMatch(home, /href=["']?\/blog\/(categories|tags)\//);
        assert.doesNotMatch(home, /class=["']?post-meta(?:["'\s>])/);
        assert.equal(existsSync(path.join(destination, 'categories/index.html')), false);
      } else {
        // Every linked taxonomy/term in the HTML must actually exist.
        for (const match of home.matchAll(/href=["']?(\/blog\/(?:categories|tags)\/[^"'\s>]*)/g)) {
          const target = path.join(destination, match[1].replace('/blog/', ''), 'index.html');
          assert.ok(existsSync(target), `Broken ${name} link: ${match[1]}`);
        }
        for (const page of ['categories/index.html', 'tags/index.html']) {
          const target = path.join(destination, page);
          if (!existsSync(target)) continue;
          const html = readFileSync(target, 'utf8');
          for (const match of html.matchAll(/href=["']?(\/blog\/(?:categories|tags)\/[^"'\s>]*)/g)) {
            assert.ok(existsSync(path.join(destination, match[1].replace('/blog/', ''), 'index.html')), `Broken ${name} index link: ${match[1]}`);
          }
        }
      }
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
