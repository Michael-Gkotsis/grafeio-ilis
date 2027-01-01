// The pure rules of the «Ρυθμίσεις» screen: the section menu and the sub-tab chosen by the route parameters
// (pages/settings/model/screenView.ts).
import { describe, expect, it } from 'vitest';
import {
  SET_GROUPS,
  SET_SECTIONS,
  groupOf,
  groupSummary,
  sectionLabel,
  sectionOf,
} from '../src/renderer/pages/settings/model/screenView';
import { groupCount } from '../src/renderer/pages/settings/model/settingsIndex';

describe('Ρυθμίσεις screen view', () => {
  it('keeps the thirteen old sections and adds `brand`, `hkrows`, `sigs`, `names` and `assets` (register, Michael 17/11)', () => {
    const oldKeys = [
      'unit',
      'rooms',
      'duty',
      'lists',
      'import',
      'files',
      'templates',
      'excel',
      'look',
      'clock',
      'esso',
      'backup',
      'update',
    ];
    const keys = SET_SECTIONS.map(([key]) => key);
    expect(keys.filter((key) => oldKeys.includes(key))).toHaveLength(13);
    // `screens`: «Οθόνες και καρτέλες» (port of main #421)
    expect([...keys].sort()).toEqual(
      [...oldKeys, 'assets', 'brand', 'cadreDuty', 'heads', 'hkrows', 'sigs', 'names', 'screens', 'today'].sort(),
    );
  });

  it('has the seven groups and their sections in the menu order', () => {
    expect(SET_GROUPS.map((group) => [group.key, group.label, group.sections])).toEqual([
      ['me', 'Η μονάδα μου', ['unit', 'heads', 'brand', 'rooms', 'esso', 'screens', 'today']],
      ['duty', 'Υπηρεσίες', ['duty', 'cadreDuty']],
      ['outs', 'Έξοδοι και ΗΚΑΙ', ['hkrows']],
      ['lists', 'Λίστες και κωδικοί', ['lists', 'assets']],
      ['files', 'Αρχεία Excel', ['import', 'files', 'names', 'templates', 'excel']],
      ['paper', 'Χαρτιά: υπογραφές και θέσεις', ['sigs']],
      ['pc', 'Αυτός ο υπολογιστής', ['look', 'clock', 'backup', 'update']],
    ]);
  });

  it('keeps the old labels of the sections', () => {
    const labels = new Map(SET_SECTIONS);
    expect(labels.get('unit')).toBe('Μονάδα και έντυπα');
    expect(labels.get('duty')).toBe('Υπηρεσίες και αργίες');
    expect(labels.get('look')).toBe('Εμφάνιση');
    expect(labels.get('sigs')).toBe('Υπογραφές');
    expect(labels.get('brand')).toBe('Τίτλος και λογότυπο');
    expect(labels.get('hkrows')).toBe('Γραμμές και ονόματα ΗΚΑΙ');
  });

  it('finds the group of every section, and of an old or unknown route value', () => {
    expect(SET_SECTIONS.every(([key]) => groupOf(key).sections.includes(key))).toBe(true);
    expect(groupOf('sigs').key).toBe('paper');
    expect(groupOf('brand').key).toBe('me');
    expect(groupOf('look').key).toBe('pc');
    expect(groupOf(sectionOf('settings')).key).toBe('me');
    expect(groupOf(sectionOf('nope')).key).toBe('me');
    expect(groupOf('zzz').key).toBe('me');
  });

  it('opens the overview for a missing or unknown tab, «Μονάδα» for the old `settings` tab (U11c)', () => {
    expect(sectionOf(undefined)).toBe('home');
    expect(sectionOf('nope')).toBe('home');
    expect(sectionOf('home')).toBe('home');
    expect(sectionOf('settings')).toBe('unit');
    expect(sectionLabel('home')).toBe('Αρχή');
    expect(SET_SECTIONS.some(([key]) => key === 'home')).toBe(false);
    expect(SET_GROUPS.some((g) => g.sections.includes('home'))).toBe(false);
  });

  it('has a one-line summary and a count for each group, the counts add up to the 54 settings (45 of checklist §16 + PA.1 «Λίστες των καταστάσεων» + PB.2a «Οδηγός ΗΚΑΙ» + PC.6a: «Δικές μου στήλες», «Καταστάσεις της ΗΚΑΙ» and «Αυτόματοι εξοδούχοι» are their own entries + L3.8 «Δικά μου πεδία» + PD.2a «Λειτουργεί και ως Κέντρο» + G1 «Παραμεθόριος» and «Κανόνες αδειών»)', () => {
    for (const g of SET_GROUPS) {
      expect(groupSummary(g.key).length, g.key).toBeGreaterThan(20);
      expect(groupCount(g.key), g.key).toBeGreaterThan(0);
    }
    expect(SET_GROUPS.reduce((n, g) => n + groupCount(g.key), 0)).toBe(61); // +3 «Επιθυμίες», «Όχι μαζί», «Βάρη»; «Κανόνες αδειών στελεχών» (ΦΕΚ step 6), «Κάτοψη θαλάμων», «Τι δείχνει το Σήμερα», «Κάτοψη οπλαποθήκης»
    expect(groupSummary('zzz')).toBe('');
    expect(groupCount('zzz')).toBe(0);
  });

  it('opens a known section as asked', () => {
    expect(SET_SECTIONS.map(([key]) => sectionOf(key))).toEqual(SET_SECTIONS.map(([key]) => key));
  });

  it('keeps the section «Υπηρεσίες και αργίες» in the menu: it is the moved line since PA.6b', () => {
    expect(SET_SECTIONS.map(([key]) => key)).toContain('duty');
    expect(groupOf('duty').sections).toEqual(['duty', 'cadreDuty']);
  });
});
