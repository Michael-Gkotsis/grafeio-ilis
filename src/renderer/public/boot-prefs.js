/*
 * Reads the display prefs before the first paint so the static skeleton in index.html has the right theme.
 *
 * Does NOT: write storage (the key grafeio.prefs is a frozen contract, prefs.ts owns every write), run any app code
 *   or throw. Any problem leaves the defaults, the same as prefs.ts does.
 * Why a plain file: CSP is script-src 'self', so no inline script; plain ES2017 (no bundler) runs before the CSS.
 * Mirrors: prefs.ts (loadPrefs/applyPrefs: data-theme, data-density, data-letters (sizePrefs.ts `lettersOf`: missing = 'l'), data-dock (dockPrefs.ts `dockOf`: missing = 'wide'), data-tips (tipsPrefs.ts `tipsOf`: missing = 'q'), old key grafeio.nav) and app.ts
 *   (usePrefsState: nav 'auto' is the rail below 1024 px). Covering test: test/boot-skeleton.test.ts.
 */
(() => {
  let theme = 'auto',
    density = 'normal',
    nav = 'auto',
    letters = 'l',
    dock = 'wide',
    tips = 'q';
  try {
    const raw = localStorage.getItem('grafeio.prefs');
    const p = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object') {
      if ('theme' in p) theme = p.theme;
      if ('density' in p) density = p.density;
      if ('nav' in p) nav = p.nav;
      if (p.letters === 'n' || p.letters === 'xl') letters = p.letters;
      if (p.dock === 'narrow') dock = 'narrow';
      if (p.tips === 'hover' || p.tips === 'off') tips = p.tips;
    }
    // old menu key, read only (prefs.ts moves it into the prefs on mount)
    const old = localStorage.getItem('grafeio.nav');
    if (old && nav === 'auto') nav = old === 'rail' ? 'rail' : 'full';
  } catch (_e) {
    /* unreadable storage: defaults */
  }
  const root = document.documentElement;
  if (theme !== 'auto') root.setAttribute('data-theme', theme);
  root.setAttribute('data-density', density);
  root.setAttribute('data-letters', letters);
  root.setAttribute('data-dock', dock);
  root.setAttribute('data-tips', tips);
  const rail = nav === 'auto' ? window.innerWidth < 1024 : nav === 'rail';
  if (rail) root.setAttribute('data-boot-nav', 'rail');
})();
