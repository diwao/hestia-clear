/* Run synchronously in the head so an explicit preference is applied before
   the article is displayed. CSS media queries also work without JavaScript. */
(() => {
  const key = 'hestia-clear:color-theme';
  const darkQuery = '(prefers-color-scheme: dark)';
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(darkQuery) : null;
  const normalize = value => value === 'light' || value === 'dark' ? value : 'system';
  let choice = 'system';
  try { choice = normalize(window.localStorage.getItem(key)); } catch { /* storage may be blocked */ }

  const root = document.documentElement;
  const darkStyles = document.querySelectorAll('[data-hestia-dark]');
  const lightStyles = document.querySelectorAll('[data-hestia-light]');
  const systemTheme = () => media?.matches ? 'dark' : 'light';
  const effective = () => choice === 'system' ? systemTheme() : choice;
  const opposite = mode => mode === 'dark' ? 'light' : 'dark';
  // One click always changes the palette when starting in system mode.
  // Cycle the opposite theme, explicit OS-matching theme, and back to system.
  const next = () => choice === 'system' ? opposite(systemTheme())
    : choice === systemTheme() ? 'system' : systemTheme();

  let button;
  const updateButton = () => {
    if (!button) return;
    const nextMode = next();
    for (const icon of button.querySelectorAll('[data-theme-icon]')) {
      icon.toggleAttribute('hidden', icon.dataset.themeIcon !== nextMode);
    }
    const labels = { system: button.dataset.themeSystem,
      light: button.dataset.themeLight, dark: button.dataset.themeDark };
    const current = choice === 'system' ? `${labels.system} (${labels[effective()]})` : labels[choice];
    const label = button.dataset.themeLabel.replace('{current}', current).replace('{next}', labels[nextMode]);
    button.setAttribute('aria-label', label);
    button.title = label;
    button.hidden = false;
  };

  const apply = () => {
    root.dataset.themeMode = choice;
    root.dataset.colorTheme = effective();
    for (const link of darkStyles) link.media = choice === 'system' ? darkQuery : choice === 'dark' ? 'all' : 'not all';
    for (const link of lightStyles) link.media = choice === 'system' ? `not ${darkQuery}` : choice === 'light' ? 'all' : 'not all';
    updateButton();
  };
  apply();
  const onSystemChange = () => apply();
  if (media?.addEventListener) media.addEventListener('change', onSystemChange);
  else if (media?.addListener) media.addListener(onSystemChange);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      choice = normalize(event.key === null ? null : event.newValue);
      apply();
    }
  });

  const initButton = () => {
    button = document.querySelector('.theme-toggle');
    if (!button) return;
    button.addEventListener('click', () => {
      choice = next();
      try {
        if (choice === 'system') window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, choice);
      } catch { /* the selection still works for this page */ }
      apply();
    });
    updateButton();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initButton, { once: true });
  else initButton();
})();
