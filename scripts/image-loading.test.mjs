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

const portrait = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEElEQVR4nGMIWHACiBhQKABpjQpRcPJIEAAAAABJRU5ErkJggg==', 'base64');
const landscape = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGMIWHACghjgLABkZApRCmH8ygAAAABJRU5ErkJggg==', 'base64');
const img = (html, alt) => {
  const tag = [...html.matchAll(/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)]
    .map(match => match[0]).find(tag => new RegExp(`\\balt=["']?${alt}(?:["'\\s>])`).test(tag));
  assert.ok(tag, `Missing image with alt="${alt}"`);
  const attributes = [...tag.matchAll(/\s+([a-zA-Z][\w:-]*)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)];
  assert.equal(new Set(attributes.map(match => match[1].toLowerCase())).size, attributes.length, tag);
  return Object.fromEntries(attributes.map(([, key, double, single, bare]) => [key, double ?? single ?? bare]));
};

test('Markdown images use eager first, lazy subsequent, safe intrinsic dimensions and full RSS URLs', () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'hestia-images-'));
  try {
    const site = path.join(temporary, 'site');
    const theme = path.join(site, 'themes/hestia-clear');
    const article = path.join(site, 'content/posts/article');
    const emptyPath = path.join(temporary, 'empty-path');
    for (const dir of [theme, article, emptyPath, path.join(site, 'assets'), path.join(site, 'static/images')]) {
      mkdirSync(dir, { recursive: true });
    }
    for (const entry of ['assets', 'layouts', 'i18n', 'static', 'theme.toml', 'hugo.toml']) {
      cpSync(path.join(root, entry), path.join(theme, entry), { recursive: true });
    }
    writeFileSync(path.join(site, 'static/images/photo.png'), portrait);
    writeFileSync(path.join(site, 'static/images/broken.png'), 'not a PNG');
    writeFileSync(path.join(site, 'assets/global.png'), landscape);
    writeFileSync(path.join(article, 'local.png'), portrait);
    cpSync(path.join(root, 'static/image/theme/favicon.svg'), path.join(article, 'vector.svg'));
    writeFileSync(path.join(article, 'index.md'), [
      '+++', 'title = "Image Article"', 'date = 2020-01-01', '+++', '',
      '![first](/images/photo.png "A title")', '',
      '![bundle](local.png?version=1#fragment)', '',
      '![global](global.png)', '',
      '![svg](vector.svg)', '',
      '![remote](https://example.invalid/remote.png?x=1&y=2)', '',
      '![network](//example.invalid/photo.png)', '',
      '![missing](/images/missing.png)', '',
      '![broken](/images/broken.png)', '',
      '![unsafe](javascript:alert%281%29)', '',
      '![traversal](/images/../images/photo.png)', '',
      'Inline ![inline](/images/photo.png) text.', '',
      '![manual](/images/photo.png)', '{loading="eager" width="80" height="120" class="custom" onerror="alert(1)"}', '',
      'Full article marker.',
    ].join('\n'));
    writeFileSync(path.join(site, 'content/posts/second.md'), '+++\ntitle="Second"\ndate=2020-01-02\n+++\n\n![second](/images/photo.png)\n');
    const config = [
      'baseURL = "https://example.invalid/blog/"', 'title = "Images"', 'theme = "hestia-clear"', 'mainSections = ["posts"]',
      '[markup.goldmark.parser]', 'wrapStandAloneImageWithinParagraph = false', '[markup.goldmark.parser.attribute]', 'block = true',
    ].join('\n') + '\n';
    const build = (name, settings, production = false) => {
      writeFileSync(path.join(site, 'hugo.toml'), settings);
      const destination = path.join(temporary, name);
      const result = spawnSync(hugo, ['--source', site, '--destination', destination, '--cacheDir', path.join(temporary, 'cache'),
        '--environment', production ? 'production' : 'development', ...(production ? ['--gc', '--minify'] : [])],
      { cwd: site, encoding: 'utf8', env: { ...process.env, PATH: emptyPath } });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      return file => readFileSync(path.join(destination, file), 'utf8');
    };
    for (const production of [false, true]) {
      const read = build(production ? 'prod' : 'dev', config, production);
      const html = read('posts/article/index.html');
      assert.deepEqual(img(html, 'first'), { src: '/images/photo.png', alt: 'first', loading: 'eager', title: 'A title', width: '2', height: '3' });
      assert.deepEqual(img(html, 'bundle'), { src: '/blog/posts/article/local.png?version=1#fragment', alt: 'bundle', loading: 'lazy', width: '2', height: '3' });
      assert.deepEqual(img(html, 'global'), { src: '/blog/global.png', alt: 'global', loading: 'lazy', width: '3', height: '2' });
      for (const alt of ['svg', 'remote', 'network', 'missing', 'broken', 'traversal']) {
        const image = img(html, alt);
        assert.equal(image.loading, 'lazy', alt);
        assert.equal(image.width, undefined, alt);
        assert.equal(image.height, undefined, alt);
      }
      assert.equal(img(html, 'svg').src, '/blog/posts/article/vector.svg');
      assert.equal(img(html, 'network').src, '//example.invalid/photo.png');
      assert.equal(img(html, 'unsafe').src, '#ZgotmplZ');
      assert.equal(img(html, 'inline').loading, 'lazy');
      assert.equal(img(html, 'inline').width, '2');
      assert.match(html, /Inline <img[^>]+> text\./);
      const manual = img(html, 'manual');
      assert.deepEqual(manual, { src: '/images/photo.png', alt: 'manual', loading: 'eager', class: 'custom', height: '120', width: '80' });
      assert.equal(img(read('posts/second/index.html'), 'second').loading, 'eager');
      for (const name of ['index.xml', 'posts/index.xml']) {
        const xml = read(name);
        assert.match(xml, /<content:encoded>[\s\S]*Full article marker/);
        for (const url of ['https://example.invalid/images/photo.png', 'https://example.invalid/blog/posts/article/local.png?version=1#fragment', 'https://example.invalid/blog/global.png', 'https://example.invalid/blog/posts/article/vector.svg']) {
          assert.ok(xml.includes(url), `Missing absolute RSS image URL: ${url}`);
        }
      }
    }
    const disabled = build('disabled', config + '\n[params]\ndisableImageLazyLoading=true\n');
    assert.equal(img(disabled('posts/article/index.html'), 'bundle').loading, 'eager');
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
