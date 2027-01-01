// PE.6: width of the side windows («Πλάτος πλαϊνών παραθύρων», Στενό / Φαρδύ): the pure rule, the root attribute, the CSS tokens.
// Purpose: pins the default (missing = «Φαρδύ»), the words, `applyPrefs` writing `data-dock`, and the pixels in the CSS (420 / 560).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DOCK_LABEL, dockOf } from '../src/renderer/shared/lib/dockPrefs';

const css = (f: string) => readFileSync(`src/renderer/${f}`, 'utf8');

describe('PE.6 dockOf', () => {
  it('a missing, damaged or unknown value is wide', () => {
    expect(dockOf({})).toBe('wide');
    expect(dockOf({ dock: 'x' })).toBe('wide');
    expect(dockOf({ dock: 'wide' })).toBe('wide');
  });
  it('narrow is kept', () => expect(dockOf({ dock: 'narrow' })).toBe('narrow'));
  it('the words are Greek', () => expect(DOCK_LABEL).toEqual({ narrow: 'Στενό', wide: 'Φαρδύ' }));
});

describe('PE.6 applyPrefs', () => {
  it('sets data-dock from the pref, wide when missing', async () => {
    const attrs = new Map<string, string>();
    vi.stubGlobal('document', {
      documentElement: {
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        removeAttribute: (k: string) => attrs.delete(k),
      },
    });
    const { applyPrefs, DEFAULT_PREFS } = await import('../src/renderer/shared/lib/prefs');
    applyPrefs(DEFAULT_PREFS);
    expect(attrs.get('data-dock')).toBe('wide');
    applyPrefs({ ...DEFAULT_PREFS, dock: 'narrow' });
    expect(attrs.get('data-dock')).toBe('narrow');
    vi.unstubAllGlobals();
  });
});

describe('PE.6 CSS', () => {
  it('the token is 560px and Στενό sets 420px', () => {
    expect(css('shared/ui/tokens.css')).toMatch(/--dock-w: 560px/);
    expect(css('app/styles/base.css')).toMatch(/\[data-dock="narrow"\]\s*{\s*--dock-w: 420px/);
  });
  it('the docked weapon panels read the token', () => {
    // the register card of «Οπλισμός»: 380 px, and 340 px with «Στενό»
    expect(css('pages/weapons/ui/weaponsRegister.css')).toMatch(
      /\[data-dock="narrow"\] \.reg--card \{\s*grid-template-columns: minmax\(0, 1fr\) 340px/,
    );
    // the vehicle card: 400 px, and 340 px with «Στενό»
    expect(css('pages/vehicles/ui/vehiclesScreen.css')).toMatch(
      /\[data-dock="narrow"\] \.veh--card \.veh__body \{\s*grid-template-columns: minmax\(0, 1fr\) 340px/,
    );
  });
});
