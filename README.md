# Hestia Clear

Hestia Clear is a minimal, responsive Hugo theme for personal blogs and
technical writing. Its stylesheet is ready to use with Hugo alone.

[Live demo](https://diwao.github.io/hestia-clear/) · [日本語](https://github.com/diwao/hestia-clear/blob/main/README.ja.md) · [Releases](https://github.com/diwao/hestia-clear/releases)

![Hestia Clear article list](https://raw.githubusercontent.com/diwao/hestia-clear/main/images/screenshot.jpg)

## Features

- Responsive, typography-focused article lists and reading pages
- Precompiled CSS; no Node.js or Tailwind build required to use the theme
- Categories, tags, pagination, and previous/next article links
- Full-text RSS with absolute links and image URLs
- Native lazy loading for Markdown images, with intrinsic dimensions when available
- System-aware light and dark modes with a persistent theme switcher
- Light and dark GitHub-style Chroma highlighting and horizontally scrollable Markdown tables
- English and Japanese interface translations
- Optional profile, social links, favicon, social sharing metadata and analytics
- Plain CSS customization without rebuilding the theme

![Hestia Clear code article](https://raw.githubusercontent.com/diwao/hestia-clear/main/images/article.jpg)

## Requirements

- Hugo v0.168.0 or later
- Go 1.26 or later and Git only if using Hugo Modules (not required for local theme installation)

Hugo v0.168.0 is the minimum supported version for security fixes. Keep Hugo up
to date with security releases.

The theme ships with its compiled stylesheet. **Node.js, npm, PostCSS and
Tailwind CSS are not required to build a site using the theme.** They are
development dependencies for contributors to Hestia Clear.

## Installation

### Hugo Modules

Add the theme to your site's `hugo.toml`:

```toml
[[module.imports]]
path = "github.com/diwao/hestia-clear"
```

If the site is not yet a Hugo module, initialize it with `hugo mod init`.
Fetch a release with `hugo mod get github.com/diwao/hestia-clear@<version>`
(replace `<version>` with the desired release tag). Commit the resulting
`go.mod` and `go.sum`, then run `hugo server` or `hugo`.

### Local theme directory

Create a new site (skip this step for an existing site), then install the
theme into the site's `themes/hestia-clear/` directory:

```sh
hugo new site my-blog
cd my-blog
git clone --branch v0.2.0 https://github.com/diwao/hestia-clear.git themes/hestia-clear
```

Update your site's `hugo.toml`:

```toml
baseURL = "https://example.org/"
title = "My Blog"
theme = "hestia-clear"
defaultContentLanguage = "en"
mainSections = ["posts"]
```

Create your first article and preview it:

```sh
hugo new content posts/hello.md
hugo server -D
```

Set `draft = false` in the article's front matter before publishing.
Run `hugo --minify` to generate the static site. No frontend dependencies or PostCSS
configuration are necessary. The `exampleSite/hugo.toml` includes sample
configuration for the theme.

### Upgrading from a PostCSS-based release

Upgrade the theme version first in a test branch. If the consuming site has no
other frontend build needs, it can remove its Tailwind/PostCSS configuration,
dependencies and npm-based build commands together with that upgrade. Keep
the old configuration until the old theme is no longer in use. The new theme
does not scan consumer Markdown or templates for Tailwind utilities; move any
site-specific styles into `assets/css/custom.css` or a separate stylesheet.
Check existing content and overrides before deploying.

## Color mode

The site follows the operating system's color preference by default. The
small icon in the header cycles through the opposite palette, the explicit
OS-matching palette, and System (monitor icon). Manual choices are stored
locally in the visitor's browser and applied before rendering the page.
System mode follows OS changes automatically, even with JavaScript disabled
(the switcher itself is then hidden).

To keep the site light and hide the switcher:

```toml
[params]
disableDarkMode = true
```

## Image loading

The first Markdown image in each article loads normally; later images use native
browser lazy loading. No JavaScript or changes to existing Markdown are required.
For supported local raster images (page resources, global assets, and root-relative
files in the conventional `static/` directory), the theme adds intrinsic width
and height to reserve space before the image loads. External images, missing
files, and unsupported formats keep their original URL without guessed dimensions.
Images are not resized or converted, and RSS continues to use real image URLs.

To turn off automatic lazy loading for the whole site, set:

```toml
[params]
disableImageLazyLoading = true
```

Where Hugo's Markdown block attributes are enabled, explicit `loading="eager"`
or `loading="lazy"` and dimensions are respected for individual images. Raw HTML
images and custom shortcodes are not changed by the Markdown image hook.

## Development

Theme contributors use Node.js 24.22.1 or a newer 24.x release, and Hugo
v0.168.0 or later. The `.nvmrc` file pins Node.js; `engines` and `.npmrc`
enforce the supported version range.

```sh
nvm install
nvm use
npm ci
npm run dev
```

Open http://localhost:1313/. The dev script builds the CSS and then starts Hugo
against `exampleSite`. To regenerate styles continuously while editing theme
source, run `npm run css:watch` in a second terminal.

- **Source:** `assets/css/main.css`, `tailwind.config.cjs`, and
  `postcss.config.cjs`. Tailwind scans theme layouts, example content,
  source styles, scripts, and explicit classes in its configuration.
- **Distributed artifact:** `assets/css/hestia.css`. It is generated,
  committed, and loaded by Hugo directly (minified and fingerprinted in
  production). Do not edit this file by hand or scan it during compilation.
- **Rebuild:** `npm run css:build`. Commit the generated CSS whenever source
  styles, relevant templates/content, or CSS tool dependencies change.
- **Verify:** `npm run css:check` checks that regenerated CSS matches the
  committed artifact without modifying it.
- **Build example:** `npm run build` regenerates CSS and runs Hugo.
- **Test:** `npm test` checks standalone distribution, RSS and accessible markup, and the Hugo XSS
  regression. The consuming-site builds run without access to Node tools.

The lockfile and npm overrides are for contributors, not consuming sites.
Tailwind v3 is retained deliberately for compatibility in this release.

## Demo site

The `exampleSite` directory is the source of the public demo. From a checkout
named `hestia-clear`, run the following with Hugo installed (no npm install):

```sh
hugo server --source exampleSite --themesDir ../..
```

GitHub Actions builds the demo using the pinned, checksum-verified Hugo
release. Pull requests build only; deployments run on `main` once GitHub Pages
is configured to use GitHub Actions as its publishing source.

## Continuous security checks

The `Security and build` GitHub Actions workflow runs on pull requests and
pushes to `dev` and `main`, on manual dispatch, and every Monday at 09:00 JST.
It installs the Node.js version from `.nvmrc`, runs a full npm dependency audit
(including development dependencies), and independently checks generated CSS freshness, builds the example site,
and runs distribution, RSS, color-mode, accessible markup and XSS regression tests with Hugo v0.168.0. Any reported npm
vulnerability fails the audit job. Install scripts are disabled during CI installs.

Pull requests run with a read-only repository token, without persisted Git
credentials or repository secrets. The workflow uses `pull_request`, not
`pull_request_target`, and does not publish the generated site. GitHub may
require approval before running workflows from external contributors.

Dependabot checks npm dependencies and pinned GitHub Actions weekly and opens
update pull requests against `dev`. Merge the `.github` configuration into the
default branch (`main`) to activate scheduled workflows and Dependabot. Scheduled
workflows audit `main`; pushes and pull requests also check changes to `dev`.
Enable Dependabot alerts and security updates in the repository's GitHub settings
if desired; those security updates operate on the default branch.

Review Node.js and Hugo security releases separately: Dependabot does not update
`.nvmrc`, the Node.js minimum in `package.json`/`package-lock.json`, or the Hugo
version and archive checksum in the workflow. When updating these versions,
also update the documented requirements and `theme.toml` as appropriate. Obtain
Hugo's Linux amd64 extended archive checksum from its official release, and
update the version and checksum together.

## Categories, tags and language

Use Hugo's built-in taxonomies in post front matter, for example:

```toml
categories = ["Development"]
tags = ["Hugo", "CSS"]
```

The main navigation links to the category and tag indexes. Categories are
ordered by post count and tags alphabetically, with counts and links to paginated
post lists. Each post and list entry links to its assigned terms; empty metadata
is omitted. If Hugo's taxonomy or term kinds are disabled, the corresponding
navigation and links are omitted. Existing post URLs remain unchanged.

Set `defaultContentLanguage = "ja"` for Japanese theme navigation and post-list
labels; English is the default. The theme uses Hugo's standard i18n files, which
can be overridden in the consuming site.

## RSS

The main and post-section RSS feeds contain each article's summary in
`description` and its full rendered HTML in `content:encoded`. RSS readers
that support the full-content field can display the whole article without
opening the website. Quoted and unquoted `href` and `src` links in rendered
article HTML are resolved against the article URL for use in feed readers.

Only regular pages in Hugo's main content sections are included; standalone
pages such as About and taxonomy-index entries are excluded. Individual term
feeds contain matching articles. Hugo infers the main section from the largest
content section; specify it explicitly for sites with multiple sections:

```toml
mainSections = ["posts"]

[services.rss]
limit = 20 # -1 (default): all published articles
```

Use Hugo's `disableKinds = ["RSS"]` to disable feeds completely. A site's own
RSS template can override the theme template.

## Customization

- To customize a consuming site without Node.js, add plain CSS to `assets/css/custom.css` in the site root. It is optional and loaded after the theme and syntax-highlighting styles. Hugo fingerprints it in production.
- Contributors can adjust Tailwind settings or component styles in `assets/css/main.css` and regenerate the distributed stylesheet.
### Syntax highlighting

Fenced Markdown code blocks use the bundled GitHub-style light palette and
Hugo's generated GitHub Dark palette by default. Only the current palette's
stylesheet applies, so no JavaScript syntax highlighter is required.
To use Hugo's own highlighting configuration instead, opt in:

```toml
[params]
useHugoHighlightSettings = true

[markup.highlight]
noClasses = true
style = "monokai"
```

When opting into custom Hugo settings, the theme no longer switches the
Chroma palette automatically. Inline colors work as before; for class-based
colors (`noClasses = false`), override `static/css/chroma.css` in the consuming
site with the desired stylesheet. Consumers can also override the render hook.

### Optional site settings

A minimal site needs only its title and base URL. No author profile, social
accounts, third-party tracking, or share image are required.

```toml
[params]
description = "A personal blog"
favicon = "images/favicon.ico"    # optional; the theme has a neutral SVG favicon
ogImage = "images/share.png"      # optional default for pages without an image
localeOgp = "en_US"               # optional override
github = "your-github-username"  # optional
x = "your-x-username"            # optional; legacy twitter is still supported
facebook = "your-facebook-name"  # optional
# googleanalytics = "G-XXXXXXXXXX"
# googlecustomsearch = "YOUR_SEARCH_ENGINE_ID"

[params.author]
name = "Your name"
profile = "A brief profile"
image = "images/author.png"       # optional; no default personal avatar

[[params.socialLinks]]
label = "Personal website"
url = "https://example.com/"

[[params.socialLinks]]
label = "Email"
url = "mailto:hello@example.com"
```

Use paths relative to the site's `static/` directory for local assets so
subdirectory deployments work. Absolute HTTP(S) image URLs also work. A post's
`image` front matter overrides the default share image. Use PNG or JPEG for
share cards. Without either image, the theme omits image metadata.

Only configured author fields and social links are rendered. Without author
fields, the author section is hidden; configured links can appear on their own.
If neither is configured, the footer is omitted. Custom links accept HTTP(S)
and mailto URLs. The old `twitter` parameter is retained and points to X; if
both `x` and `twitter` are set, `x` wins. Google Analytics and Programmable
Search stay inactive unless configured.

### Color customization without Tailwind or Node.js

Set the following CSS custom properties in your site's
`assets/css/custom.css` (space-separated RGB channels, not hex values):

```css
:root {
  --hestia-primary: 15 23 42;
  --hestia-primary-foreground: 255 255 255;
  --hestia-link: 50 115 220;
  --hestia-background: 255 255 255;
  --hestia-footer-background: 15 23 42;
}
```

These control the accent/navigation/button color, button text, links, page
background, and footer background respectively. Other shades and code syntax
colors can be overridden with ordinary CSS; keep sufficient contrast when
customizing. The defaults preserve the original light palette. Unscoped custom
properties override both modes. To customize only the selected dark palette,
use `:root[data-color-theme="dark"]` in your custom stylesheet (for visitors
with JavaScript enabled); use a matching `prefers-color-scheme` media query
for a no-JavaScript fallback.

### Upgrading from the personal-image defaults

The theme no longer ships a personal avatar, favicon, or OGP image. If a
previous installation relied on the old `image/theme/author.png`,
`image/theme/favicon.ico` or `image/theme/og.png`, copy the files from the
previous pinned theme into your site's `static/image/theme/` before upgrading,
and set `params.author.image`, `params.favicon`, and `params.ogImage` as needed.
Keep the existing file paths if you want to preserve old published image URLs.
The neutral SVG favicon is used only when no custom favicon is configured.
For Japanese theme UI set `defaultContentLanguage = "ja"`.

## License

MIT License
