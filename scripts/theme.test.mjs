import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const program = readFileSync(path.join(root, 'assets/js/theme.js'), 'utf8');
const storageKey = 'hestia-clear:color-theme';

function simulate({ systemDark = false, saved = null, storageBlocked = false } = {}) {
  const html = { dataset: {} };
  const dark = [{}, {}], light = [{}];
  const icons = ['light', 'dark', 'system'].map(themeIcon => ({ dataset: { themeIcon }, toggleAttribute: function (key, value) { this[key] = value; } }));
  const listeners = {}, documentEvents = {}, buttonEvents = {};
  const button = {
    hidden: true,
    dataset: { themeSystem: 'System', themeLight: 'Light', themeDark: 'Dark', themeLabel: '{current} / {next}' },
    querySelectorAll: () => icons,
    setAttribute: (key, value) => { button[key] = value; },
    addEventListener: (key, handler) => { buttonEvents[key] = handler; },
  };
  let value = saved;
  let mediaChange;
  const media = { matches: systemDark, addEventListener: (_, callback) => { mediaChange = callback; } };
  const fail = () => { if (storageBlocked) throw new Error('storage unavailable'); };
  const window = {
    matchMedia: () => media,
    localStorage: {
      getItem: key => { assert.equal(key, storageKey); fail(); return value; },
      setItem: (key, v) => { assert.equal(key, storageKey); fail(); value = v; },
      removeItem: key => { assert.equal(key, storageKey); fail(); value = null; },
    },
    addEventListener: (key, callback) => { listeners[key] = callback; },
  };
  const document = {
    documentElement: html,
    querySelectorAll: s => s === '[data-hestia-dark]' ? dark : light,
    readyState: 'loading',
    addEventListener: (key, callback) => { documentEvents[key] = callback; },
    querySelector: () => button,
  };
  runInNewContext(program, { window, document });
  assert.equal(button.hidden, true, 'button remains hidden until the DOM is ready');
  const state = (choice, effective, next) => {
    assert.equal(html.dataset.themeMode, choice);
    assert.equal(html.dataset.colorTheme, effective);
    assert.deepEqual(dark.map(v => v.media), Array(2).fill(choice === 'system' ? '(prefers-color-scheme: dark)' : effective === 'dark' ? 'all' : 'not all'));
    assert.equal(light[0].media, choice === 'system' ? 'not (prefers-color-scheme: dark)' : effective === 'light' ? 'all' : 'not all');
    if (next) {
      assert.equal(button.hidden, false);
      assert.equal(icons.find(i => !i.hidden).dataset.themeIcon, next);
      assert.ok(button['aria-label'].length > 0);
      assert.equal(button.title, button['aria-label']);
    }
  };
  return { state, ready: () => documentEvents.DOMContentLoaded(), click: () => buttonEvents.click(),
    changeOS: v => { media.matches = v; mediaChange(); }, storage: () => value,
    fromOtherTab: v => listeners.storage({ key: storageKey, newValue: v }) };
}

test('theme preference follows OS, cycles, persists and resets', () => {
  const light = simulate();
  light.state('system', 'light');
  light.ready();
  light.state('system', 'light', 'dark');
  light.click(); light.state('dark', 'dark', 'light'); assert.equal(light.storage(), 'dark');
  light.click(); light.state('light', 'light', 'system'); assert.equal(light.storage(), 'light');
  light.click(); light.state('system', 'light', 'dark'); assert.equal(light.storage(), null);
  light.changeOS(true); light.state('system', 'dark', 'light');
  light.click(); light.state('light', 'light', 'dark');
  light.changeOS(false); light.state('light', 'light', 'system');
  light.fromOtherTab('dark'); light.state('dark', 'dark', 'light');
  const saved = simulate({ systemDark: true, saved: 'light' });
  saved.state('light', 'light');
  saved.ready(); saved.state('light', 'light', 'dark');
  const blocked = simulate({ systemDark: true, storageBlocked: true });
  blocked.ready(); blocked.state('system', 'dark', 'light');
  blocked.click(); blocked.state('light', 'light', 'dark');
  const invalid = simulate({ saved: 'invalid' }); invalid.ready(); invalid.state('system', 'light', 'dark');
});

test('Hugo serves paired, mutually exclusive styles, early script and an opt-out', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'hestia-theme-test-'));
  try {
    const site = path.join(tmp, 'site'), theme = path.join(site, 'themes/hestia-clear');
    mkdirSync(theme, { recursive: true });
    for (const entry of ['assets', 'layouts', 'i18n', 'static', 'hugo.toml', 'theme.toml']) {
      cpSync(path.join(root, entry), path.join(theme, entry), { recursive: true });
    }
    mkdirSync(path.join(site, 'content/posts'), { recursive: true });
    mkdirSync(path.join(site, 'assets/css'), { recursive: true });
    writeFileSync(path.join(site, 'content/posts/code.md'), '+++\ntitle = "Code"\n+++\n\n```js\nconst x = 1;\n```\n');
    writeFileSync(path.join(site, 'assets/css/custom.css'), 'body { --custom-probe: 1; }');
    const config = 'baseURL = "https://example.invalid/blog/"\ntitle = "Test"\ntheme = "hestia-clear"\n';
    const build = (name, extra = '') => {
      writeFileSync(path.join(site, 'hugo.toml'), config + extra);
      const destination = path.join(tmp, name);
      const result = spawnSync('hugo', ['--source', site, '--destination', destination, '--cacheDir', path.join(tmp,'cache'), '--environment','production'], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      return { destination, page: readFileSync(path.join(destination,'posts/code/index.html'),'utf8') };
    };
    const { page, destination } = build('dark');
    assert.match(page, /href="\/blog\/css\/chroma\.css" media="not \(prefers-color-scheme: dark\)" data-hestia-light/);
    const darkLinks = Array.from(page.matchAll(/href="(\/blog\/css\/[^"]+)"[^>]+media="\(prefers-color-scheme: dark\)" data-hestia-dark/g));
    assert.equal(darkLinks.length, 2);
    for (const [, url] of darkLinks) assert.ok(existsSync(path.join(destination, url.slice('/blog/'.length))));
    const chroma = darkLinks.find(m => m[1].includes('chroma-dark'))[1];
    const darkCss = readFileSync(path.join(destination, chroma.slice('/blog/'.length)), 'utf8');
    assert.match(darkCss, /\.chroma/);
    assert.match(darkCss, /#ff7b72/i, 'GitHub Dark keyword palette');
    assert.match(page, /<button class="theme-toggle" type="button" hidden/);
    const script = page.match(/<script src="(\/blog\/js\/theme\.min\.[a-f0-9]+\.js)"/);
    assert.ok(script);
    assert.ok(page.indexOf(script[0]) < page.indexOf('</head>'));
    assert.ok(page.indexOf('chroma-dark') < page.indexOf('custom.min'));
    assert.ok(existsSync(path.join(destination, script[1].slice('/blog/'.length))));
    assert.match(page, /<pre[^>]*class="chroma"/);
    const disabled = build('disabled','[params]\ndisableDarkMode = true\n').page;
    assert.doesNotMatch(disabled, /theme-toggle|data-hestia-dark|chroma-dark|js\/theme\./);
    assert.match(disabled, /href="\/blog\/css\/chroma\.css"/);
    const custom = build('custom','[params]\nuseHugoHighlightSettings = true\n[markup.highlight]\nnoClasses = true\nstyle = "monokai"\n').page;
    assert.match(custom, /theme-toggle/);
    assert.doesNotMatch(custom, /chroma-dark|data-hestia-light/);
    assert.match(custom, /background-color:#272822/);
    const japanese = build('ja','defaultContentLanguage = "ja"\n').page;
    assert.match(japanese, /カラーテーマ/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
