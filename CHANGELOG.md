# Changelog

## Unreleased

### Added
- System-aware light/dark color modes, an accessible header switcher with persistent choices, matching GitHub Dark syntax highlighting, and an optional light-only setting.
- Native lazy loading for Markdown images after the first image in each article, with intrinsic dimensions for recognized local raster images and an optional site-wide opt-out.

## 0.2.0

### Added
- Distributable precompiled stylesheet, with production minification and fingerprinting.
- Category and tag indexes, post metadata links, and English/Japanese UI translations.
- Full-text RSS with summaries, absolute URLs and configurable post count.
- Optional author/social settings, neutral default favicon, and CSS customization variables.
- Keyboard-scrollable Markdown tables, improved text contrast and heading hierarchy.
- Default light Chroma highlighting for fenced code blocks.
- GitHub Pages demo, screenshots and bilingual installation documentation.

### Maintenance
- Updated development tooling: PostCSS 8.5.35, Autoprefixer 10.7.1, PostCSS CLI 12.0.0 and GitHub Actions setup-node 7.2.0.
- Updated the Tailwind Typography selector parser dependency to 6.1.6 to address a security advisory.

### Compatibility and upgrade notes
- Minimum Hugo version: 0.168.0. Node.js is required only to develop the theme, not to use it.
- The theme no longer scans consumer templates for Tailwind utility classes. Move site-specific styles into ordinary CSS.
- Previously bundled personal avatar, favicon, and OGP image have been removed. Copy any images you still use to the consuming site and configure their paths.
- The full-text feed includes posts from Hugo's main content sections, not standalone pages. Sites with a custom RSS template may keep their override.
- Use `params.useHugoHighlightSettings = true` to opt into custom Hugo highlighting settings.
- Review the migration instructions in the README before updating an existing site.

## Previous releases

See [GitHub Releases](https://github.com/diwao/hestia-clear/releases) for v0.1.0 and v0.1.1.
