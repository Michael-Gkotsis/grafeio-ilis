// PR 3.2 (P-185, P-267 a b c e, P-134 a, P-249 e, P-265 h): the search knows everyday words, the shortcuts table has
// all 19 keys and agrees with the real handlers, the help of «Σήμερα» names what the screen has, the room shows
// for namesakes. Fake names only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { actionMatches } from '../src/renderer/app/usePaletteItems';
import { roomPart } from '../src/renderer/app/paletteWho';
import { matchShortcut, type KeyInput } from '../src/renderer/app/shortcuts';
import { SHORTCUT_ROWS, shortcutTable } from '../src/renderer/guideKeys';
import { GUIDE } from '../src/renderer/guideText';
import { searchSettings, isTabWhere } from '../src/renderer/pages/settings/model/settingsIndex';
import { norm } from '../src/shared/text';
import { fakeState } from './fixtures';

const ctx = {
  nav: { go: () => {} },
  state: fakeState(6),
  today: '2026-11-17',
  tomorrow: '2026-11-18',
  usb: () => {},
} as unknown as PaletteContext;
const titles = (q: string) =>
  paletteActions(ctx)
    .filter((a) => actionMatches(a, norm(q)))
    .map((a) => a.t);

describe('Ctrl+K knows everyday words', () => {
  it.each([
    ['χάρτης', 'Χάρτης…'],
    ['χάρτη', 'Χάρτης…'],
    ['δικές μου στήλες', 'Δικές μου στήλες'],
    ['στήλες ΗΚΑΙ', 'Δικές μου στήλες'],
    ['νέος μήνας', 'Νέος μήνας'],
    ['μετάθεση', 'Εκτός δύναμης'],
    ['απόσπαση', 'Κινήσεις'],
    ['στικάκι', 'Αντίγραφο σε USB'],
    ['usb', 'Αντίγραφο σε USB'],
    ['επιστροφή', 'Γύρισε'],
    ['γύρισε', 'Γύρισε'],
    ['επιστροφη αναρρωτικης', 'Γύρισε'],
  ])('%s finds %s', (q, part) => {
    expect(
      titles(q).some((t) => t.includes(part)),
      titles(q).join(' | '),
    ).toBe(true);
  });

  it('keeps the old whole-text match and finds nothing for nonsense', () => {
    expect(titles('δν')).toContain('Εξοδούχοι σήμερα');
    expect(titles('ξξξψψψ')).toEqual([]);
    expect(titles('')).toHaveLength(paletteActions(ctx).length);
  });

  it('opens «Δικές μου στήλες» on its own tab of «ΗΚΑΙ › Στήσιμο» (PC.6a)', () => {
    const calls: unknown[][] = [];
    const nav = { go: (...a: unknown[]) => calls.push(a) };
    const a = paletteActions({ ...ctx, nav } as unknown as PaletteContext).find((x) =>
      x.t.includes('Δικές μου στήλες'),
    );
    a?.fn();
    expect(calls[0]).toEqual(['hkai', { hkset: 'cols' }]);
  });
});

describe('the settings search knows everyday words', () => {
  const tab = (q: string) => searchSettings(q).map((e) => (isTabWhere(e.where) ? e.where.tab : e.where.view));
  it.each([
    ['χάρτης', 'files'],
    ['χάρτη', 'files'],
    ['Δικές μου στήλες', 'hkai'],
    ['στήλες ΗΚΑΙ', 'hkai'],
    ['νέος μήνας', 'files'],
    ['στικάκι', 'backup'],
    ['επιστροφή', 'duty'],
  ])('%s leads to %s', (q, where) => {
    const found = tab(q);
    expect(found.length, q).toBeGreaterThan(0);
    expect(found.includes(where) || found.includes('guard'), found.join()).toBe(true);
  });
});

describe('the table of shortcuts', () => {
  const ev = (o: Partial<KeyInput> & { key: string }): KeyInput => ({
    code: '',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    repeat: false,
    ...o,
  });
  const samples: Record<string, KeyInput> = {
    'Ctrl+K': ev({ key: 'k', ctrlKey: true }),
    'Ctrl+F': ev({ key: 'f', ctrlKey: true }),
    'Ctrl+N': ev({ key: 'n', ctrlKey: true }),
    'Ctrl+Shift+N': ev({ key: 'N', ctrlKey: true, shiftKey: true }),
    'Ctrl+Z': ev({ key: 'z', ctrlKey: true }),
    'Ctrl+B': ev({ key: 'b', ctrlKey: true }),
    'Ctrl+E': ev({ key: 'e', ctrlKey: true }),
    'Ctrl+Shift+D': ev({ key: 'D', ctrlKey: true, shiftKey: true }),
    'Alt+1 … Alt+9': ev({ key: '1', code: 'Digit1', altKey: true }),
    'Alt+0': ev({ key: '0', code: 'Digit0', altKey: true }),
    'Alt+←': ev({ key: 'ArrowLeft', altKey: true }),
    F1: ev({ key: 'F1' }),
    'Shift+F1': ev({ key: 'F1', shiftKey: true }),
  };

  it('has all 19 keys, each once', () => {
    expect(SHORTCUT_ROWS).toHaveLength(19);
    expect(new Set(SHORTCUT_ROWS.map((r) => r.keys)).size).toBe(19);
  });

  it('agrees with matchShortcut: every global row is answered with its id, no id is missing', () => {
    const globals = SHORTCUT_ROWS.filter((r) => r.global);
    expect(globals).toHaveLength(13);
    for (const r of globals) expect(matchShortcut(samples[r.keys] as KeyInput, false)?.id, r.keys).toBe(r.global);
    const ids = [
      'palette',
      'newNote',
      'declare',
      'undo',
      'diag',
      'toggleRail',
      'reports',
      'back',
      'view',
      'find',
      'legend',
      'help',
    ];
    expect(new Set(globals.map((r) => r.global))).toEqual(new Set(ids));
  });

  it('agrees with the handlers of the screens (the keys exist in the source)', () => {
    const src = (f: string) => readFileSync('src/renderer/' + f, 'utf8');
    expect(src('shared/ui/SheetNav.tsx')).toMatch(/ArrowDown[\s\S]*PageDown[\s\S]*ArrowUp[\s\S]*PageUp/);
    expect(src('pages/guard/model/useGuardFocus.ts')).toContain("e.key === 'N'");
    for (const f of [
      'pages/weapons/model/useWeaponBulk.ts',
      'features/weapon-move/model/useBulkFix.ts',
      'features/weapon-move/model/useOutPop.ts',
    ])
      expect(src(f)).toContain('[1-9]');
    expect(src('app/useShortcuts.ts')).toContain('e.button === 3');
  });

  it('is the table the guide shows, with the keys that were missing', () => {
    const basics = GUIDE.find((t) => t.id === 'basics')?.body ?? '';
    expect(basics).toContain(shortcutTable());
    for (const k of ['Ctrl+B', 'Ν', '1 … 9', '↑ ↓', 'PageUp PageDown']) expect(basics).toContain('`' + k + '`');
  });
});

describe('«Βοήθεια» of «Σήμερα»', () => {
  const body = GUIDE.find((t) => t.id === 'today')?.body ?? '';
  it('names the parts the screen has', () => {
    for (const w of [
      'Κάνε κάτι τώρα',
      'Η Ίλη τώρα',
      'Οι δουλειές της μέρας',
      'Τα χαρτιά της μέρας',
      'Αντίγραφο σε USB',
      'Γύρισε',
    ])
      expect(body, w).toContain(w);
  });
  it('does not name what the screen no longer has', () => {
    for (const w of ['Κενές αύριο', 'Από το προηγούμενο άνοιγμα', 'Έντυπα ημέρας', 'Οι μεγάλοι αριθμοί'])
      expect(body, w).not.toContain(w);
  });
  it('every part it names is a title in the screen source', () => {
    const ui = ['TodayTiles', 'LochosNow', 'TodayJobs', 'EndedToday', 'TodayCards']
      .map((f) => readFileSync('src/renderer/pages/today/ui/' + f + '.tsx', 'utf8'))
      .join('\n');
    for (const w of [
      'Κάνε κάτι τώρα',
      'Οι δουλειές της μέρας',
      'Τέλος άδειας σήμερα',
      'Ποιοι γυρίζουν και πότε',
      'Λήγουν',
    ])
      expect(ui, w).toContain(w);
    const boxes = readFileSync('src/renderer/pages/today/model/nowBoxes.ts', 'utf8');
    for (const w of ['Δύναμη', 'Παρόντες', 'Κωλυόμενοι', 'Απόντες', 'Όπλα εκτός']) expect(boxes, w).toContain(w);
  });
});

describe('the room for namesakes', () => {
  const st = { rooms: { n: 8, names: ['', '', 'ΘΑΛΑΜΟΣ Γ'] } } as never;
  it('shows «Θ3» or the own name', () => {
    expect(roomPart({ room: 5 }, st)).toBe(' · Θ5');
    expect(roomPart({ room: 3 }, st)).toBe(' · ΘΑΛΑΜΟΣ Γ');
  });
  it('shows nothing without a room or in a unit with no rooms', () => {
    expect(roomPart({ room: null }, st)).toBe('');
    expect(roomPart({ room: 2 }, { rooms: { n: 0 } } as never)).toBe('');
  });
});
