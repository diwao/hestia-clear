import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const hugo = process.env.PATH.split(path.delimiter)
  .map(dir => path.resolve(dir, process.platform === 'win32' ? 'hugo.exe' : 'hugo'))
  .find(candidate => existsSync(candidate));
assert.ok(hugo, 'Hugo must be installed');

test('Full-text RSS and accessible article markup work in a new Node-free site', () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'hestia-quality-'));
  try {
    const site = path.join(temporary, 'site');
    const theme = path.join(site, 'themes/hestia-clear');
    const emptyPath = path.join(temporary, 'empty-path');
    mkdirSync(theme, { recursive: true });
    mkdirSync(emptyPath);
    for (const entry of ['assets', 'layouts', 'i18n', 'static', 'theme.toml', 'hugo.toml']) {
      cpSync(path.join(root, entry), path.join(theme, entry), { recursive: true });
    }
    const article = path.join(site, 'content/posts/article');
    mkdirSync(article, { recursive: true });
    mkdirSync(path.join(site, 'content/guides'), { recursive: true });
    cpSync(path.join(root, 'static/image/theme/favicon.svg'), path.join(article, 'picture.svg'));
    const base = 'baseURL = "https://example.invalid/blog/"\ntitle = "RSS & quality"\ntheme = "hestia-clear"\nmainSections = ["posts"]\n';
    writeFileSync(path.join(article, 'index.md'), [
      '+++', 'title = "Article & picture"', 'date = 2020-01-01', 'tags = ["sample"]', 'categories=["sample"]', '+++', '',
      'Intro text.', '', '<!--more-->', '', '## Full body', '', 'FULL_BODY_MARKER & more.', '',
      '![Picture](picture.svg)', '', '[Relative](../second/) [Root](/root/) [Fragment](#full-body) [External](https://example.org/) [Query](?a=1&b=2)', '',
      '| **Name** | Value |', '| :--- | ---: |', '| A | B |', '',
      '```html', '<a href="/do-not-rewrite">Example</a>', '```', '',
    ].join('\n'));
    writeFileSync(path.join(site, 'content/posts/second.md'), '+++\ntitle = "Second"\ndate = 2020-01-02\ntags = ["sample"]\n+++\n\nSecond article.\n');
    writeFileSync(path.join(site, 'content/posts/draft.md'), '+++\ntitle = "DRAFT_MARKER"\ndraft = true\n+++\n\nDraft.\n');
    writeFileSync(path.join(site, 'content/posts/future.md'), '+++\ntitle = "FUTURE_MARKER"\ndate = 2099-01-01\n+++\n\nFuture.\n');
    writeFileSync(path.join(site, 'content/about.md'), '+++\ntitle = "ABOUT_MARKER"\n+++\n\nAbout.\n');
    writeFileSync(path.join(site, 'content/guides/guide.md'), '+++\ntitle = "GUIDE_MARKER"\n+++\n\nGuide.\n');
    const build = (name, config, production = false) => {
      writeFileSync(path.join(site, 'hugo.toml'), config);
      const destination = path.join(temporary, name);
      const result = spawnSync(hugo, ['--source', site, '--destination', destination,
        '--cacheDir', path.join(temporary, 'cache'),
        '--environment', production ? 'production' : 'development',
        ...(production ? ['--gc', '--minify'] : [])], {
        cwd: site, encoding: 'utf8', env: { ...process.env, PATH: emptyPath },
      });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      return { read: name => readFileSync(path.join(destination, name), 'utf8'), destination };
    };
    const countItems = xml => [...xml.matchAll(/<item>/g)].length;
    const readFeed = (site, name) => site.read(name);
    for (const production of [false, true]) {
      const output = build(production ? 'prod' : 'dev', base, production);
      for (const name of ['index.xml', 'posts/index.xml', 'tags/sample/index.xml']) {
        const xml = readFeed(output, name);
        assert.equal(countItems(xml), 2, name);
        assert.match(xml, /xmlns:content=["']http:\/\/purl.org\/rss\/1.0\/modules\/content\/["']/);
        assert.match(xml, /<content:encoded>[\s\S]*FULL_BODY_MARKER/);
        assert.doesNotMatch(xml, /ABOUT_MARKER|GUIDE_MARKER|DRAFT_MARKER|FUTURE_MARKER/);
        const summary = [...xml.matchAll(/<description>([\s\S]*?)<\/description>/g)].at(-1)[1];
        assert.match(summary, /Intro text/);
        assert.doesNotMatch(summary, /FULL_BODY_MARKER/);
        assert.match(xml, /Article &amp; picture/);
        assert.match(xml, /https:\/\/example\.invalid\/blog\/posts\/article\/picture\.svg/);
        assert.match(xml, /https:\/\/example\.invalid\/blog\/posts\/second\//);
        assert.match(xml, /https:\/\/example\.invalid\/root\//);
        assert.match(xml, /https:\/\/example\.invalid\/blog\/posts\/article\/#full-body/);
        assert.match(xml, /https:\/\/example\.invalid\/blog\/posts\/article\/\?a=1&amp;amp;b=2/);
        assert.match(xml, /https:\/\/example\.org\//);
        assert.doesNotMatch(xml, /https:\/\/example\.invalid\/do-not-rewrite/);
      }
      assert.equal(countItems(output.read('categories/index.xml')), 0, 'No taxonomy-index items');
      assert.equal(countItems(output.read('guides/index.xml')), 0, 'No non-post section items');
      const html = output.read('posts/article/index.html');
      assert.match(html, /class=["']?table-scroll/);
      assert.match(html, /tabindex=["']?0/);
      assert.match(html, /scope=["']?col/);
      assert.match(html, /<strong>Name<\/strong>/);
      assert.match(html, /text-align:\s*right/);
      assert.match(html, /<pre[^>]*class=["']?chroma/);
      assert.match(output.read('index.html'), /<h3 class=["']?post-item__title/);
      assert.match(output.read('tags/sample/index.html'), /<h2 class=["']?post-item__title/);
      assert.match(output.read('posts/index.html'), /<h2 class=["']?post-item__title/);
    }
    const limited = build('limited', base + '\n[services.rss]\nlimit=1\n');
    assert.equal(countItems(limited.read('index.xml')), 1);
    assert.match(limited.read('index.xml'), /<title>Second<\/title>/);
    const zero = build('zero', base + '\n[services.rss]\nlimit=0\n');
    assert.equal(countItems(zero.read('index.xml')), 2, 'Hugo normalizes zero to its unlimited default');
    const disabled = build('disabled', base + '\ndisableKinds = ["RSS"]\n');
    assert.equal(existsSync(path.join(disabled.destination, 'index.xml')), false);
    assert.doesNotMatch(disabled.read('index.html'), /application\/rss\+xml/);
    const custom = build('custom', base + '\n[params]\nuseHugoHighlightSettings=true\n[markup.highlight]\nnoClasses=true\nstyle="monokai"\n');
    assert.match(custom.read('posts/article/index.html'), /<pre[^>]*background-color:#272822/);
    rmSync(path.join(site, 'content/posts'), { recursive: true });
    const empty = build('empty', base);
    assert.equal(countItems(empty.read('index.xml')), 0);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
