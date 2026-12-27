import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
assert.ok(hugo, 'Hugo must be installed to run the settings tests');

test('Generic defaults and optional author, social, metadata and color settings work without Node', () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'hestia-settings-'));
  try {
    const site = path.join(temporary, 'site');
    const theme = path.join(site, 'themes/hestia-clear');
    const emptyPath = path.join(temporary, 'empty-path');
    mkdirSync(theme, { recursive: true });
    mkdirSync(emptyPath);
    for (const entry of ['assets', 'layouts', 'i18n', 'static', 'theme.toml', 'hugo.toml']) {
      cpSync(path.join(root, entry), path.join(theme, entry), { recursive: true });
    }
    mkdirSync(path.join(site, 'content/posts'), { recursive: true });
    mkdirSync(path.join(site, 'static/images'), { recursive: true });
    mkdirSync(path.join(site, 'assets/css'), { recursive: true });
    // A real image asset for the test references.
    for (const file of ['avatar.svg', 'custom-icon.svg', 'share.svg', 'article.svg']) {
      cpSync(path.join(root, 'static/image/theme/favicon.svg'), path.join(site, 'static/images', file));
    }
    writeFileSync(path.join(site, 'content/posts/first.md'), '+++\ntitle = "First"\n+++\n\nContent.\n');
    writeFileSync(path.join(site, 'content/posts/second.md'), '+++\ntitle = "Second"\nimage = "images/article.svg"\n+++\n\nContent.\n');
    writeFileSync(path.join(site, 'assets/css/custom.css'), ':root { --hestia-primary: 12 80 65; --hestia-link: 10 95 80; }\n');
    const base = `baseURL = "https://example.invalid/blog/"
title = "Settings test"
theme = "hestia-clear"
defaultContentLanguage = "en"
`;
    const build = (name, config, production = false) => {
      const destination = path.join(temporary, name);
      writeFileSync(path.join(site, 'hugo.toml'), config);
      const result = spawnSync(hugo, ['--source', site, '--cacheDir', path.join(temporary, 'cache'),
        '--destination', destination, '--environment', production ? 'production' : 'development',
        ...(production ? ['--gc', '--minify'] : [])],
        { encoding: 'utf8', cwd: site, env: { ...process.env, PATH: emptyPath } });
      assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
      return { read: name => readFileSync(path.join(destination, name), 'utf8'), destination };
    };

    const defaults = build('defaults', base);
    const home = defaults.read('index.html');
    assert.doesNotMatch(home, /<footer\b|name="author"|property="og:image"|name="twitter:image:src"/);
    assert.match(home, /name="twitter:card" content="summary"/);
    assert.match(home, /href="\/blog\/image\/theme\/favicon\.svg"/);
    assert.ok(existsSync(path.join(defaults.destination, 'image/theme/favicon.svg')));
    for (const file of ['author.png', 'og.png', 'favicon.ico']) {
      assert.equal(existsSync(path.join(defaults.destination, 'image/theme', file)), false, 'No personal assets should be shipped');
    }
    assert.doesNotMatch(home, /diwao|_diwao|googletagmanager\.com|cse\.google\.com/);
    assert.match(defaults.read('posts/second/index.html'), /property="og:image" content="https:\/\/example\.invalid\/blog\/images\/article\.svg"/);
    assert.match(defaults.read('posts/second/index.html'), /property="og:type" content="article"/);

    const linksOnly = build('links', base + '\n[params]\ntwitter = "legacy"\n');
    assert.match(linksOnly.read('index.html'), /href="https:\/\/x\.com\/legacy"/);
    assert.doesNotMatch(linksOnly.read('index.html'), /class="author__heading"|<img/);

    const configured = build('configured', base.replace('= "en"', '= "ja"') + `
[params]
favicon = "images/custom-icon.svg"
ogImage = "images/share.svg"
github = "example-user"
twitter = "legacy"
x = "@newuser"
facebook = "example-page"
googleanalytics = "G-TEST"
googlecustomsearch = "TEST_SEARCH"
[params.author]
name = "Sample Person"
profile = "A sample profile."
image = "images/avatar.svg"
[[params.socialLinks]]
label = "My website"
url = "https://example.org/"
[[params.socialLinks]]
label = "Email"
url = "mailto:hello@example.org"
[[params.socialLinks]]
label = "Unsafe"
url = "javascript:alert(1)"
`);
    const html = configured.read('index.html');
    assert.match(html, /class="author__heading">著者/);
    assert.match(html, /name="author" content="Sample Person"/);
    assert.match(html, /src="\/blog\/images\/avatar\.svg"/);
    assert.match(html, /href="\/blog\/images\/custom-icon\.svg"/);
    assert.match(html, /property="og:locale" content="ja_JP"/);
    assert.match(html, /property="og:image" content="https:\/\/example\.invalid\/blog\/images\/share\.svg"/);
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    assert.match(html, /name="twitter:creator" content="@newuser"/);
    assert.match(html, /https:\/\/github\.com\/example-user/);
    assert.match(html, /https:\/\/x\.com\/newuser/);
    assert.match(html, /https:\/\/www\.facebook\.com\/example-page/);
    assert.match(html, /https:\/\/example\.org\//);
    assert.match(html, /mailto:hello@example\.org/);
    assert.doesNotMatch(html, /x\.com\/legacy|javascript:alert|Unsafe/);
    assert.match(html, /googletagmanager\.com\/gtag\/js\?id=G-TEST/);
    assert.match(html, /cse\.google\.com\/cse\.js\?cx=/);
    assert.match(configured.read('404.html'), /ページが見つかりません/);
    assert.match(configured.read('posts/first/index.html'), /property="og:image" content="https:\/\/example\.invalid\/blog\/images\/share\.svg"/);
    assert.match(configured.read('posts/second/index.html'), /property="og:image" content="https:\/\/example\.invalid\/blog\/images\/article\.svg"/);

    const production = build('production', base, true);
    const minified = production.read('index.html');
    const stylesheet = minified.match(/href\s*=\s*["']?(\/blog\/css\/hestia\.min\.[a-f0-9]+\.css)/)[1];
    const custom = minified.match(/href\s*=\s*["']?(\/blog\/css\/custom\.min\.[a-f0-9]+\.css)/)[1];
    assert.ok(minified.indexOf(stylesheet) < minified.indexOf(custom));
    assert.match(production.read(stylesheet.replace('/blog/', '')), /--hestia-primary:15 23 42/);
    assert.match(production.read(stylesheet.replace('/blog/', '')), /var\(--hestia-link\)/);
    assert.match(production.read(custom.replace('/blog/', '')), /--hestia-primary:12 80 65/);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
