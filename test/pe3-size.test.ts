// PE.3: size of the whole window (zoom) and size of the letters: the pure rules and the build step.
// Purpose: pins the four zoom steps and the keys, the old-prefs reading (missing = 100% and Μεγάλα), the 125% warning, the
//   one-time note rule, `applyPrefs`, and the PostCSS plugin that makes font sizes follow `--ls`.
import { describe, expect, it, vi } from 'vitest';
import postcss from 'postcss';
import lettersScale from '../scripts/postcss-letters.mjs';
import {
  LETTERS_NOTE,
  needsLettersNote,
  sampleTitle,
  stepZoom,
  zoomAfterKey,
  zoomKey,
  zoomOf,
  zoomWarning,
  lettersOf,
} from '../src/renderer/shared/lib/sizePrefs';
import { matchShortcut } from '../src/renderer/app/shortcuts';

const key = (k: string, extra: object = {}) => ({
  key: k,
  code: '',
  ctrlKey: true,
  metaKey: false,
  altKey: false,
  ...extra,
});

describe('PE.3 zoom steps', () => {
  it('steps through 90/100/110/125 only and stops at the ends', () => {
    expect(stepZoom(100, 1)).toBe(110);
    expect(stepZoom(110, 1)).toBe(125);
    expect(stepZoom(125, 1)).toBe(125);
    expect(stepZoom(100, -1)).toBe(90);
    expect(stepZoom(90, -1)).toBe(90);
    expect(stepZoom(104, 1)).toBe(110);
  });
  it('Ctrl + = - 0 and the numpad; nothing without Ctrl or with Alt', () => {
    expect(zoomKey(key('='))).toBe('in');
    expect(zoomKey(key('+'))).toBe('in');
    expect(zoomKey(key('-'))).toBe('out');
    expect(zoomKey(key('0'))).toBe('reset');
    expect(zoomKey(key('x', { code: 'NumpadAdd' }))).toBe('in');
    expect(zoomKey(key('=', { ctrlKey: false }))).toBeNull();
    expect(zoomKey(key('=', { altKey: true }))).toBeNull();
    expect(zoomAfterKey(125, 'reset')).toBe(100);
    expect(zoomAfterKey(100, 'out')).toBe(90);
  });
  it('these keys are not one of the app shortcuts', () => {
    for (const k of ['=', '+', '-', '0'])
      expect(matchShortcut({ ...key(k), shiftKey: false, repeat: false }, false)).toBeNull();
  });
});

describe('PE.3 old prefs', () => {
  it('missing fields = 100% and Μεγάλα; unknown values too', () => {
    expect(zoomOf({})).toBe(100);
    expect(lettersOf({})).toBe('l');
    expect(zoomOf({ zoom: 77 })).toBe(100);
    expect(zoomOf({ zoom: 110 })).toBe(110);
    expect(lettersOf({ letters: 'n' })).toBe('n');
    expect(lettersOf({ letters: 'xl' })).toBe('xl');
    expect(lettersOf({ letters: 'zzz' as 'n' })).toBe('l');
  });
  it('the note: only for prefs saved before, never chosen, never seen', () => {
    expect(needsLettersNote({}, true)).toBe(true);
    expect(needsLettersNote({}, false)).toBe(false);
    expect(needsLettersNote({ sizeSeen: true }, true)).toBe(false);
    expect(needsLettersNote({ letters: 'n' }, true)).toBe(false);
    expect(LETTERS_NOTE).toBe('Τα γράμματα μεγάλωσαν. Άλλαξέ το στις Ρυθμίσεις › Εμφάνιση.');
  });
});

describe('PE.3 texts', () => {
  it('the warning shows only at 125% on 1024×768 or smaller', () => {
    expect(zoomWarning(125, 1024, 768)).toBe(
      'Η οθόνη σου είναι 1024×768. Με 125% κάποια κουμπιά δεν χωρούν. Προτείνεται ως 110%.',
    );
    expect(zoomWarning(125, 800, 600)).toContain('800×600');
    expect(zoomWarning(110, 1024, 768)).toBeNull();
    expect(zoomWarning(125, 1366, 768)).toBeNull();
  });
  it('the sample title', () => expect(sampleTitle(110, 'l')).toBe('Δείγμα · 110% · Μεγάλα γράμματα'));
});

describe('PE.3 applyPrefs', () => {
  it('sets data-letters and calls api.setZoom with the factor', async () => {
    const attrs = new Map<string, string>();
    const root = {
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
      getAttribute: (k: string) => attrs.get(k) ?? null,
    };
    vi.stubGlobal('document', { documentElement: root });
    const setZoom = vi.fn();
    vi.stubGlobal('window', { api: { setZoom } });
    const { applyPrefs, DEFAULT_PREFS } = await import('../src/renderer/shared/lib/prefs');
    applyPrefs({ ...DEFAULT_PREFS, zoom: 110 });
    applyPrefs({ ...DEFAULT_PREFS, zoom: 110, letters: 'xl' });
    expect(setZoom).toHaveBeenCalledTimes(2);
    expect(setZoom).toHaveBeenCalledWith(1.1);
    expect(attrs.get('data-letters')).toBe('xl');
    vi.unstubAllGlobals();
  });
});

describe('PE.3 build step', () => {
  it('font sizes in px follow --ls; other sizes stay', async () => {
    const css =
      '.a{font-size:13px;line-height:20px}:root{--t-md:14.5px;--h-ctl:40px}.b{font-size:var(--t-sm)}.c{font-size:1.2em}';
    const out = (await postcss([lettersScale()]).process(css, { from: undefined })).css;
    expect(out).toContain('font-size:calc(13px + var(--ls, 0px))');
    expect(out).toContain('--t-md:calc(14.5px + var(--ls, 0px))');
    expect(out).toContain('line-height:20px');
    expect(out).toContain('--h-ctl:40px');
    expect(out).toContain('font-size:var(--t-sm)');
    expect(out).toContain('font-size:1.2em');
  });
  it('the size of a font shorthand follows --ls, the line height stays', async () => {
    const css = '.m{font:600 11px/1 var(--f-mono)}.n{font:12px var(--f-body)}.o{font:inherit}';
    const out = (await postcss([lettersScale()]).process(css, { from: undefined })).css;
    expect(out).toContain('font:600 calc(11px + var(--ls, 0px))/1 var(--f-mono)');
    expect(out).toContain('font:calc(12px + var(--ls, 0px)) var(--f-body)');
    expect(out).toContain('font:inherit');
  });
});
