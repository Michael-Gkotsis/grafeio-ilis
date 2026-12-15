// @vitest-environment jsdom
// PE.5 «Βοήθεια στα πεδία»: the texts, the pref, the CSS switch, and F1 / Esc / the mouse on a field label.
// Purpose: pins that every tip is short Greek in the words of the app, that a missing `tips` pref reads as «Με «?»»,
//   that `applyPrefs` and boot-prefs.js write `data-tips`, and the key rules of shared/ui/tips.ts (@decision Michael 15/12, C20):
//   F1 in a field with a tip shows the tip, F1 again (or F1 in a field with no tip, or with the help off) goes on to the
//   guide, Esc closes only the tip, Shift+F1 is not touched.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIELD_TIPS, tipProps, tipText, type TipId } from '../src/renderer/shared/lib/fieldTips';
import { TIPS_LABEL, TIPS_ROW, tipsOf } from '../src/renderer/shared/lib/tipsPrefs';
import { matchShortcut } from '../src/renderer/app/shortcuts';

const file = (f: string) => readFileSync(`src/renderer/${f}`, 'utf8');
const ids = Object.keys(FIELD_TIPS) as TipId[];
/** ASCII words that a tip may keep (names of programs). */
const LATIN_OK = new Set(['Excel', 'Word']);

describe('PE.5 the texts', () => {
  it('there are tips', () => expect(ids.length).toBeGreaterThan(40));
  it.each(ids)('%s is short Greek text with no Latin word', (id) => {
    const t = tipText(id);
    expect(t.trim()).toBe(t);
    expect(t.length).toBeGreaterThan(10);
    expect(t.length).toBeLessThanOrEqual(200);
    expect(/[Α-Ωα-ω]/.test(t)).toBe(true);
    const latin = (t.match(/[A-Za-z]{2,}/g) ?? []).filter((w) => !LATIN_OK.has(w));
    expect(latin).toEqual([]);
    expect(t.endsWith('.') || t.endsWith('…') || t.endsWith(')') || t.endsWith('»')).toBe(true);
  });
  it('the id is form.field and tipProps gives the attribute', () => {
    for (const id of ids) expect(id).toMatch(/^[a-z]+\.[a-zA-Z]+$/);
    expect(tipProps('person.asm')).toEqual({ 'data-ftip': FIELD_TIPS['person.asm'] });
    expect(tipProps()).toEqual({});
  });
  it('the ΑΣΜ tip says what the import does', () => expect(tipText('person.asm')).toMatch(/Δυναμολόγιο/));
});

describe('PE.5 the pref', () => {
  it('a missing, damaged or unknown value is q', () => {
    expect(tipsOf({})).toBe('q');
    expect(tipsOf({ tips: 'x' })).toBe('q');
    expect(tipsOf({ tips: 'q' })).toBe('q');
  });
  it('hover and off are kept', () => {
    expect(tipsOf({ tips: 'hover' })).toBe('hover');
    expect(tipsOf({ tips: 'off' })).toBe('off');
  });
  it('the words are the ones of the mockup', () => {
    expect(TIPS_LABEL).toEqual({ q: 'Με «?»', hover: 'Μόνο με το ποντίκι', off: 'Κλειστή' });
    expect(TIPS_ROW).toEqual({ title: 'Βοήθεια στα πεδία', help: 'Μια σύντομη εξήγηση δίπλα σε κάθε πεδίο.' });
  });
  it('applyPrefs writes data-tips, q when missing', async () => {
    const attrs = new Map<string, string>();
    const root = document.documentElement;
    const set = vi.spyOn(root, 'setAttribute').mockImplementation((k, v) => void attrs.set(k, v));
    const { applyPrefs, DEFAULT_PREFS } = await import('../src/renderer/shared/lib/prefs');
    applyPrefs(DEFAULT_PREFS);
    expect(attrs.get('data-tips')).toBe('q');
    applyPrefs({ ...DEFAULT_PREFS, tips: 'off' });
    expect(attrs.get('data-tips')).toBe('off');
    set.mockRestore();
  });
  it('boot-prefs.js reads the same field before the first paint', () => {
    const js = file('public/boot-prefs.js');
    expect(js).toMatch(/tips = 'q'/);
    expect(js).toMatch(/p\.tips === 'hover' \|\| p\.tips === 'off'/);
    expect(js).toMatch(/setAttribute\('data-tips', tips\)/);
  });
  it('the «?» is drawn by CSS only in mode q', () => {
    const css = file('shared/ui/FieldTip.css');
    expect(css).toMatch(/:root\[data-tips="q"\] \[data-ftip\]::after\s*{\s*content: "\?"/);
    expect(css).not.toMatch(/!important/);
    expect(file('shared/ui/ui.css')).toMatch(/FieldTip\.css/);
  });
  it('the settings row sits before «Γράφε μόνο κεφαλαία»', () => {
    const card = file('pages/settings/ui/sections/AppearanceCard.tsx');
    expect(card.indexOf('<TipsRow />')).toBeGreaterThan(card.indexOf('<DockRow />'));
    expect(card.indexOf('<TipsRow />')).toBeLessThan(card.indexOf('<CapsRow />'));
  });
});

describe('PE.5 F1 and Shift+F1 in the shortcut table', () => {
  const key = (k: string, shiftKey = false) =>
    ({ key: k, code: k, ctrlKey: false, metaKey: false, shiftKey, altKey: false, repeat: false }) as KeyboardEvent;
  it('stay the guide and the legend', () => {
    expect(matchShortcut(key('F1'), true)).toEqual({ id: 'help' });
    expect(matchShortcut(key('F1', true), true)).toEqual({ id: 'legend' });
  });
});

describe('PE.5 mouse, F1 and Esc', () => {
  let host: HTMLElement;
  let guide: ReturnType<typeof vi.fn>;
  let dialogEsc: ReturnType<typeof vi.fn>;
  const root = document.documentElement;
  const tipBox = () => document.querySelector('.tip') as HTMLElement;
  const press = (
    k: string,
    init: KeyboardEventInit = {},
    target: Element = document.activeElement ?? document.body,
  ) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
  };

  beforeAll(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { installTips } = await import('../src/renderer/shared/ui/tips');
    installTips();
    // what shortcuts.ts and useEscape do: bubble listeners on the document
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F1') guide();
      if (e.key === 'Escape') dialogEsc();
    });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });
  beforeEach(() => {
    guide = vi.fn();
    dialogEsc = vi.fn();
    root.setAttribute('data-tips', 'q');
    host?.remove();
    host = document.createElement('div');
    host.innerHTML =
      '<div class="field"><label class="field__label" for="a" data-ftip="Το πρώτο πεδίο.">Α</label><input id="a"></div>' +
      '<div class="field"><label class="field__label" for="b">Β</label><input id="b"></div>';
    document.body.appendChild(host);
    document.getElementById('a')?.focus();
    press('Escape', {}, document.body); // closes whatever the last test left
    dialogEsc.mockClear();
  });

  it('F1 in a field with a tip shows the tip and does not open the guide', () => {
    press('F1');
    expect(tipBox().classList.contains('is-on')).toBe(true);
    expect(tipBox().textContent).toBe('Το πρώτο πεδίο.');
    expect(guide).not.toHaveBeenCalled();
  });
  it('F1 again, while the tip is open, goes to the guide and closes the tip', () => {
    press('F1');
    press('F1');
    expect(guide).toHaveBeenCalledTimes(1);
    expect(tipBox().classList.contains('is-on')).toBe(false);
  });
  it('Esc closes the tip and the dialog does not see it; the next Esc reaches the dialog', () => {
    press('F1');
    press('Escape');
    expect(tipBox().classList.contains('is-on')).toBe(false);
    expect(dialogEsc).not.toHaveBeenCalled();
    press('Escape');
    expect(dialogEsc).toHaveBeenCalledTimes(1);
  });
  it('F1 in a field with no tip is the guide', () => {
    document.getElementById('b')?.focus();
    press('F1');
    expect(guide).toHaveBeenCalledTimes(1);
    expect(tipBox().classList.contains('is-on')).toBe(false);
  });
  it('Shift+F1 and Ctrl+F1 are not used by the tip', () => {
    press('F1', { shiftKey: true });
    press('F1', { ctrlKey: true });
    expect(guide).toHaveBeenCalledTimes(2);
    expect(tipBox().classList.contains('is-on')).toBe(false);
  });
  it('with the help «Κλειστή» F1 is the guide', () => {
    root.setAttribute('data-tips', 'off');
    press('F1');
    expect(guide).toHaveBeenCalledTimes(1);
    expect(tipBox().classList.contains('is-on')).toBe(false);
  });
  it('the mouse over the label shows the tip after a short pause, in q and in hover; not in off', () => {
    vi.useFakeTimers();
    const label = host.querySelector('label') as HTMLElement;
    for (const [mode, shown] of [
      ['q', true],
      ['hover', true],
      ['off', false],
    ] as const) {
      root.setAttribute('data-tips', mode);
      label.dispatchEvent(new Event('pointerover', { bubbles: true }));
      vi.advanceTimersByTime(500);
      expect(tipBox().classList.contains('is-on')).toBe(shown);
      label.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    }
    vi.useRealTimers();
  });
  it('a plain data-tip still works and Esc does not stop for it', () => {
    vi.useFakeTimers();
    const btn = document.createElement('button');
    btn.setAttribute('data-tip', 'Κουμπί');
    host.appendChild(btn);
    btn.dispatchEvent(new Event('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(500);
    expect(tipBox().textContent).toBe('Κουμπί');
    press('Escape');
    expect(dialogEsc).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
