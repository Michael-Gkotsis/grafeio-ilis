// The search index of «Ρυθμίσεις» (pages/settings/model/settingsIndex.ts): every route is real, every §16 home is
// reachable, and the office words and typing habits (accents, Latin letters) find the right card first.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSources } from './support/source-scan';
import { SET_GROUPS, SET_SECTIONS } from '../src/renderer/pages/settings/model/screenView';
import {
  ROUTES,
  SETTINGS_INDEX,
  isTabWhere,
  markParts,
  pathOf,
  searchSettings,
  wordsOf,
} from '../src/renderer/pages/settings/model/settingsIndex';
import { SCREEN_IDS } from '../src/renderer/app/screenId';

const first = (q: string) => searchSettings(q)[0];
const tabOf = (q: string) => {
  const w = first(q)?.where;
  return w && isTabWhere(w) ? w.tab : undefined;
};

describe('settings search index', () => {
  it('has one entry per section and 61 rows (checklist §16 + PA.1 «Λίστες των καταστάσεων» + PC.6a: Στήλες, Καταστάσεις και Αυτόματοι εξοδούχοι of the ΗΚΑΙ + L3.8 «Δικά μου πεδία» + PD.2a «Λειτουργεί και ως Κέντρο» + G1 «Παραμεθόριος» and «Κανόνες αδειών» + the two duty checks of a period)', () => {
    // PR 2.35: the section «Υπηρεσίες στελεχών» opens Στελέχη › Υπηρεσίες (ROUTES.cadreDuty), the others open their own card
    const sections = SETTINGS_INDEX.filter((e) => e.words === '' && (isTabWhere(e.where) || e.where === ROUTES.cadreDuty));
    expect(sections.map((e) => e.label)).toEqual(SET_SECTIONS.map(([, label]) => label));
    expect(SETTINGS_INDEX).toHaveLength(SET_SECTIONS.length + 63); // +3 «Επιθυμίες», «Όχι μαζί», «Βάρη»; «Κανόνες αδειών στελεχών» (ΦΕΚ step 6), «Κάτοψη θαλάμων», «Τι δείχνει το Σήμερα», «Κάτοψη οπλαποθήκης»
  });

  it('points every entry at a real section, sub-tab or screen', () => {
    const tabs = SET_SECTIONS.map(([key]) => key);
    for (const e of SETTINGS_INDEX) {
      if (isTabWhere(e.where)) {
        expect(tabs).toContain(e.where.tab);
      } else {
        expect(SCREEN_IDS as readonly string[]).toContain(e.where.view);
        expect(pathOf(e.where)).toMatch(/^Οθόνη /);
      }
    }
  });

  it('reaches every group of the menu', () => {
    for (const g of SET_GROUPS) {
      const reached = SETTINGS_INDEX.some((e) => isTabWhere(e.where) && g.sections.includes(e.where.tab));
      expect(reached, g.label).toBe(true);
    }
  });

  it('keeps the routes equal to the Ctrl+K commands where one exists', () => {
    const palette = readFileSync('src/renderer/app/paletteActions.ts', 'utf8');
    expect(palette).toContain("'guard', {\n      gopen: 'rules',");
    expect(ROUTES.rules.params).toEqual({ gopen: 'rules' });
    expect(palette).toContain("tab: 'sigs'");
    expect(palette).toContain("'Οπλισμός'");
    // the guard screen reads `gopen`: `rules`, or a tab of the rules dialog
    // (scan the whole renderer: the guard and people screens move between folders)
    const renderer = readSources().map((s) => s.text);
    const inRenderer = (text: string) => renderer.some((t) => t.includes(text));
    for (const k of ['rules', 'order', 'hours']) expect(inRenderer(`value: '${k}'`), k).toBe(true);
    expect(ROUTES.order.params.gopen).toBe('order');
    expect(ROUTES.hours.params.gopen).toBe('hours');
    expect(inRenderer("ptab: v === 'imer'")).toBe(true);
  });

  it('finds the card by its office words, with or without accents', () => {
    expect(tabOf('υπογραφ')).toBe('sigs');
    expect(first('υπογραφ')?.label).toBe('Υπογραφές');
    // PA.1: the penalty kinds are the tab «Λίστες» of Καταστάσεις › Ποινές now, so «ποιν» opens that page, not Ρυθμίσεις
    expect(first('ποιν')?.where).toBe(ROUTES.statusLists);
    expect(tabOf('ζωνη ωρας')).toBe('clock');
    expect(tabOf('ΖΩΝΗ ΩΡΑΣ')).toBe('clock');
    expect(tabOf('γραμματα')).toBe('excel');
    expect(tabOf('προτυπα εφαρμογης')).toBe('templates');
  });

  it('UX step 0 (4/12): the old names still find the settings, and the new names find them too', () => {
    // old names
    expect(tabOf('εισαγωγη δυναμολογιου')).toBe('import');
    expect(tabOf('templates')).toBe('templates');
    expect(tabOf('πυκνοτητα')).toBe('look');
    expect(tabOf('προεπισκοπηση excel')).toBe('look');
    expect(searchSettings('σειρα δικαιοσυνης').some((e) => e.where === ROUTES.order)).toBe(true);
    // new names
    expect(tabOf('φερε δυναμολογιο')).toBe('import');
    expect(tabOf('το excel της μοναδας')).toBe('templates');
    expect(tabOf('μεγεθος οθονης')).toBe('look');
    expect(tabOf('το χαρτι στην οθονη')).toBe('look');
    expect(searchSettings('πως διαλεγει η εφαρμογη').some((e) => e.where === ROUTES.order)).toBe(true);
  });

  it('finds the duty rules by «κανονες» without accents', () => {
    const hits = searchSettings('κανονες');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((e) => !isTabWhere(e.where) && e.where.params?.gopen === 'rules')).toBe(true);
    // G1: «Κανόνες αδειών στρατιωτών» is the one other place with the word; ΦΕΚ step 6: the card of the στελέχη too
    const cadre = (e: (typeof hits)[number]) => e.label.startsWith('Κανόνες αδειών στελεχών');
    const rest = hits.filter((e) => !cadre(e));
    expect(rest.every((e) => !isTabWhere(e.where) && (e.where.view === 'guard' || e.where === ROUTES.leaveRules))).toBe(true);
  });

  it('finds ΕΣΣΟ typed in Latin letters and Latin look-alikes', () => {
    expect(tabOf('ESSO')).toBe('esso');
    expect(tabOf('essο')).toBe('esso');
    expect(tabOf('EKDOSEIS')).toBeUndefined();
    expect(searchSettings('AΡΓΙΕΣ').some((e) => e.where === ROUTES.holidays)).toBe(true);   // PA.6b: Υπηρεσίες › Ρύθμιση › Αργίες
  });

  it('needs every word, puts label hits first and returns nothing for an empty query', () => {
    expect(searchSettings('')).toEqual([]);
    expect(searchSettings('   ')).toEqual([]);
    expect(searchSettings('υπογραφ ζωνη')).toEqual([]);
    const hits = searchSettings('ωρες');
    const firstWords = hits.findIndex((e) => !normLabelHas(e.label, 'ΩΡΕΣ'));
    expect(firstWords).toBeGreaterThan(0);
    expect(hits.slice(firstWords).every((e) => !normLabelHas(e.label, 'ΩΡΕΣ'))).toBe(true);
  });

  it('lists a section and a row with the same name once', () => {
    const names = searchSettings('ενημερωσεις').map((e) => `${e.label}|${pathOf(e.where)}`);
    expect(new Set(names).size).toBe(names.length);
  });

  it('names the path of a result', () => {
    expect(pathOf({ tab: 'sigs' })).toBe('Χαρτιά: υπογραφές και θέσεις › Υπογραφές');
    expect(pathOf(ROUTES.sistat)).toBe('Οθόνη Υπηρεσίες › Σ.Ι. και καταστάσεις');   // PA.6b: was { tab: 'duty', dsub: 'si' }
    expect(pathOf(ROUTES.rules)).toBe('Οθόνη Υπηρεσίες › Ρύθμιση › Κανόνες υπηρεσιών');
  });

  it('marks the typed words without accents and keeps the text whole', () => {
    const parts = markParts('Υπογραφές ανά έντυπο', wordsOf('υπογραφ εντυπ'));
    expect(parts.map((p) => p.text).join('')).toBe('Υπογραφές ανά έντυπο');
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['Υπογραφ', 'έντυπ']);
    expect(markParts('Λίστες', wordsOf('xyz'))).toEqual([{ text: 'Λίστες', hit: false }]);
  });
});

function normLabelHas(label: string, word: string): boolean {
  return label.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(word);
}
