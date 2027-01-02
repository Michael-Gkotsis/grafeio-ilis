// Ctrl+K knows the newer pages and windows (Μέτρα, Δικά μου πεδία, Οδηγός υπηρεσιών, Νέα ΗΚΑΙ, offices, Κέντρο, ...),
// each opens with the route parameter its page reads, and a hidden screen or a read-only office drops them.
import { describe, expect, it } from 'vitest';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { actionMatches } from '../src/renderer/app/usePaletteItems';
import { norm } from '../src/shared/text';
import { fakeState } from './fixtures';

const calls: unknown[][] = [];
const make = (over: Partial<PaletteContext> = {}) =>
  ({
    nav: { go: (...a: unknown[]) => calls.push(a) },
    state: fakeState(6),
    today: '2026-12-17',
    tomorrow: '2026-12-18',
    usb: () => {},
    ...over,
  }) as unknown as PaletteContext;
const find = (q: string, ctx = make()) => paletteActions(ctx).filter((a) => actionMatches(a, norm(q)));

describe('Ctrl+K newer commands', () => {
  it.each([
    ['κάτοψη οπλαποθήκης', 'Κάτοψη οπλαποθήκης'],
    ['ευεργετικά μέτρα', 'Ευεργετικά Μέτρα'],
    ['δικά μου πεδία', 'Δικά μου πεδία…'],
    ['πρόσκληση γραφείου', 'Πρόσκληση γραφείου…'],
    ['οδηγός υπηρεσιών', 'Οδηγός υπηρεσιών…'],
    ['επιθυμίες', 'Επιθυμίες για υπηρεσία…'],
    ['όχι μαζί', 'Όχι μαζί…'],
    ['νέα ηκαι από το μηδέν', 'από το μηδέν…'],
    ['λήξεις', 'Λήξεις'],
    ['τέλος εσσο', 'Τέλος ΕΣΣΟ…'],
    ['λειτουργεί και ως κέντρο', 'Λειτουργεί και ως Κέντρο'],
    ['νέα ερώτηση', 'Αναλύσεις › Διάλεξε πίνακα…'],
    ['γραφείο χωρίς εφαρμογή', 'Γραφείο χωρίς εφαρμογή…'],
    ['επίπεδο γραφείου', 'Επίπεδο γραφείου'],
    ['κεφαλαία', 'Μέγεθος γραμμάτων'],
  ])('%s finds %s', (q, part) => {
    expect(
      find(q).some((a) => a.t.includes(part)),
      find(q)
        .map((a) => a.t)
        .join(' | '),
    ).toBe(true);
  });

  it('opens each page with the route parameter it reads', () => {
    const open = (title: string) => {
      calls.length = 0;
      paletteActions(make())
        .find((a) => a.t.startsWith(title))!
        .fn();
      return calls[0];
    };
    expect(open('Στελέχη › Ευεργετικά Μέτρα')).toEqual(['cadre', { cview: 'measures' }]);
    expect(open('Δικά μου πεδία…')).toEqual(['people', { ownf: '1' }]);
    expect(open('Οδηγός υπηρεσιών…')).toEqual(['guard', { svcwiz: '1' }]);
    expect(open('Νέα ΗΚΑΙ από το μηδέν…')).toEqual(['hkai', { hknew: '1' }]);
    expect(open('Τέλος ΕΣΣΟ…')).toEqual(['templates', { tab: 'unit' }]);
    expect(open('Αναλύσεις › Διάλεξε πίνακα…')).toEqual(['analyses', { tvs: '1' }]);
  });

  it('a read-only office loses the commands that write, a hidden screen loses its own', () => {
    const titles = (c: PaletteContext) => paletteActions(c).map((a) => a.t);
    const ro = titles(make({ readOnly: true }));
    for (const t of ['Δικά μου πεδία…', 'Οδηγός υπηρεσιών…', 'Πρόσκληση γραφείου…', 'Τέλος ΕΣΣΟ…'])
      expect(ro).not.toContain(t);
    expect(ro).toContain('Στελέχη › Ευεργετικά Μέτρα');
    const st = fakeState(6);
    const hidden = make({
      state: { ...st, settings: { ...st.settings, hide: ['cadre.measures', 'analyses'] } } as never,
    });
    const h = titles(hidden);
    expect(h).not.toContain('Στελέχη › Ευεργετικά Μέτρα');
    expect(h).not.toContain('Αναλύσεις › Διάλεξε πίνακα…');
  });

  it('keeps every older command', () => {
    const t = paletteActions(make()).map((a) => a.t);
    for (const old of [
      'Εξοδούχοι σήμερα',
      'Λήξεις (τι λήγει τις επόμενες μέρες)',
      'Οδηγός ΗΚΑΙ',
      'Υπηρεσίες › Ποιος κάνει τι',
    ])
      expect(
        t.some((x) => x.startsWith(old.slice(0, 12))),
        old,
      ).toBe(true);
  });
});
