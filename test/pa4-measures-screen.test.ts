// PA.4 «Ευεργετικά Μέτρα»: the screens — the tab (list, open measure, members), the two windows, and the read-only office. Fake names only.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { MeasureDialog } from '../src/renderer/pages/cadre/ui/MeasureDialog';
import { MemberMeasureDialog } from '../src/renderer/pages/cadre/ui/MemberMeasureDialog';
import { measureItems } from '../src/core/cadre/measureList';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { apply, type Command } from '../src/shared/commands';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const CFG = {
  groups: [
    {
      id: 'g1',
      name: 'ΑΥΔΜ',
      services: [{ id: 's1', name: 'Αξιωματικός ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' }],
    },
  ],
} as unknown as CadreDutyCfg;
let world: H.World;
let withMeasures: H.World;
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: H.TODAY, newId: () => 'y' + ++n }).state;
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');
const render = (w: H.World, params: Record<string, unknown>, comp?: ComponentType<never>, props: object = {}) =>
  flat(
    H.renderIn(
      w,
      'cadre',
      params,
      comp ? createElement(comp as ComponentType<object>, props) : createElement(CadreScreen),
    ),
  );

beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
  let s = run(world.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  const [a, b] = s.cadreList.filter((c) => c.active);
  s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { group: 'g1', no24: { until: '2026-12-31' } } });
  s = run(s, {
    t: 'saveMeasure',
    measure: { name: 'Μητέρα ανηλίκου', stops: { h24: true, dows: [6, 0] }, length: { t: 'until' }, warn: 30 },
  });
  s = run(s, { t: 'saveMeasure', measure: { name: 'Θηλασμός', stops: { all: true }, length: { t: 'none' } } });
  s = run(s, {
    t: 'setMemberMeasure',
    cid: b.id,
    mid: 'm1',
    on: true,
    from: '2026-11-01',
    to: '2027-02-14',
    why: 'παιδί γεν. 14/02/2025',
  });
  withMeasures = { ...world, state: s, store: { ...world.store, state: s } };
});

describe('Στελέχη › Ευεργετικά Μέτρα (nav param cview=measures)', () => {
  it('the tab bar has the new tab, with the number of members who have a measure today', () => {
    expect(render(world, {})).toContain('Ευεργετικά Μέτρα</button>'); // nobody has one: no number
    expect(render(withMeasures, {})).toContain('Ευεργετικά Μέτρα (2)</button>');
  });
  it('the list: four built-in measures first, then the own ones with their line; «+ Νέο μέτρο»; the note', () => {
    const out = render(withMeasures, { cview: 'measures' });
    const names = [...out.matchAll(/class="meas__item"[^>]*><b>([^<]*)<\/b><small>([^<]*)<\/small>/g)].map((m) => [
      m[1],
      m[2],
    ]);
    expect(names).toEqual([
      ['Καμία υπηρεσία', 'βασικό · ελαφράς υπηρεσίας · κανένας'],
      ['Μόνο κάποιες υπηρεσίες', 'βασικό · ελαφράς υπηρεσίας · κανένας'],
      ['Όχι 24ωρες', 'βασικό · 1 στέλεχος · λήγει 31/12'],
      ['Όχι κάποιες μέρες', 'βασικό · κανένας'],
      // the ready measures of the ΦΕΚ (proposal 14)
      ['Μονογονέας', 'ΦΕΚ · κανένας'],
      ['Μητέρα παιδιού ως 2 ετών', 'ΦΕΚ · κανένας'],
      ['Αποκλειστική επιμέλεια τέκνου', 'ΦΕΚ · κανένας'],
      ['Σύζυγος με αναπηρία ή σε νοσοκομείο', 'ΦΕΚ · κανένας'],
      ['Εγκυμοσύνη', 'ΦΕΚ · κανένας'],
      ['Εξωσωματική', 'ΦΕΚ · κανένας'],
      ['Γονέας, ως 2 νυχτερινές τον μήνα', 'ΦΕΚ · κανένας'],
      ['Ζευγάρι γονέων που υπηρετούν', 'ΦΕΚ · κανένας'],
      ['Μητέρα ανηλίκου', 'δικό σου · 1 στέλεχος · λήγει 14/02'],
      ['Θηλασμός', 'δικό σου · κανένας'],
    ]);
    expect(out).toContain('+ Νέο μέτρο');
    expect(out).toContain('Τα 4 πρώτα μέτρα είναι αυτά που είχε ως τώρα το «Στοιχεία υπηρεσιών»');
    // the first measure is open: «Καμία υπηρεσία», no member, no «Άλλαξε…» of the measure (basic ones are not changed here)
    expect(out).toContain('<h3>Καμία υπηρεσία</h3>');
    expect(out).toContain('Κανένα στέλεχος δεν έχει αυτό το μέτρο.');
  });
  it('the open measure (param mid): the sentence, «Τι σταματά», the members table, «+ Βάλε στέλεχος», «Άλλαξε…» and «Απόκρυψη»', () => {
    const out = render(withMeasures, { cview: 'measures', mid: 'm1' });
    expect(out).toContain('<h3>Μητέρα ανηλίκου</h3>');
    expect(out).toContain(
      'Όποιος το έχει δεν μπαίνει σε 24ωρες υπηρεσίες και σε υπηρεσίες σαββάτου και κυριακής. Κρατά ως μια μέρα που λες. Σε ειδοποιεί 30 μέρες πριν λήξει.',
    );
    expect(out).toContain('Τι σταματά:');
    expect(out).toContain(
      '<span class="meas__chip">24ωρες υπηρεσίες</span><span class="meas__chip">Σάββατο, Κυριακή</span>',
    );
    expect(out).toContain(
      '<td class="meas__c">01/11/2026 – 14/02/2027<div class="meas__left">σε 97 μέρες</div></td><td class="meas__c">παιδί γεν. 14/02/2025</td>',
    );
    expect(out).toContain('+ Βάλε στέλεχος');
    expect(out).toContain('Απόκρυψη');
    expect(out).toMatch(/<h3>Μητέρα ανηλίκου<\/h3><button[^>]*>Άλλαξε…/);
  });
  it('a built-in measure shows its members from the old fields, and has no «Άλλαξε…» / «Απόκρυψη» of its own', () => {
    const out = render(withMeasures, { cview: 'measures', mid: 'b:no24' });
    expect(out).toContain('<h3>Όχι 24ωρες</h3>');
    expect(out).toContain('<td class="meas__c">ως 31/12/2026<div class="meas__left">');
    expect(out).not.toContain('Απόκρυψη');
  });
  it('a measure at the end of the list with no member says so', () => {
    expect(render(withMeasures, { cview: 'measures', mid: 'm2' })).toContain('Κανένα στέλεχος δεν έχει αυτό το μέτρο.');
  });
  it('the tab shows nothing that writes in a read-only office (child office, «Όλη η Μονάδα»); the own office keeps every button', () => {
    const child = { id: 'c1', level: 'company', name: '1ος Λόχος' } as ScopeValue['office'];
    const scope = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({
      office,
      all,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
    });
    const draw = (sc: ScopeValue) =>
      flat(
        H.renderIn(
          withMeasures,
          'cadre',
          { cview: 'measures', mid: 'm1' },
          createElement(ScopeCtx.Provider, { value: sc }, createElement(CadreScreen)),
        ),
      );
    const writes = ['+ Νέο μέτρο', '+ Βάλε στέλεχος', 'Βγάλ’ το', 'Απόκρυψη', 'Άλλαξε…'];
    const own = draw(scope(null, null));
    for (const w of writes) expect(own, w).toContain(w);
    for (const sc of [scope(child, null), scope(null, [child as never])]) {
      const out = draw(sc);
      for (const w of writes) expect(out, w).not.toContain(w);
      expect(out).toContain('<h3>Μητέρα ανηλίκου</h3>');
      expect(out).toContain('παιδί γεν. 14/02/2025');
    }
  });
});

describe('the windows', () => {
  const svcs = CFG.groups[0].services;
  const names = (ids: string[]) => ids.join(', ');
  it('«Νέο ευεργετικό μέτρο» (B14): the fields, the sentence at the bottom, «Αποθήκευση» closed with the reason', () => {
    const out = render(world, {}, MeasureDialog as never, { svcs, names, onSave: async () => true, onClose: () => {} });
    for (const t of [
      'Νέο ευεργετικό μέτρο',
      'Όνομα',
      'Τι σταματά (διάλεξε ένα ή περισσότερα)',
      'Όλες τις υπηρεσίες (καμία υπηρεσία)',
      'Όλες εκτός από:',
      'Τις 24ωρες υπηρεσίες',
      'Υπηρεσίες που τελειώνουν μετά τις:',
      'Κάποιες μέρες:',
      'Τις αργίες',
      'Πόσο κρατά',
      'Χωρίς λήξη',
      'Ως μια μέρα που λες',
      'Να ζητά αιτία',
      'Έτσι θα δουλεύει: διάλεξε τι σταματά το μέτρο.',
    ])
      expect(out).toContain(t);
    expect(out).toMatch(/<button[^>]*disabled[^>]*>Αποθήκευση/);
  });
  it('«Μέτρο …» of an own measure opens with its values', () => {
    const m = measureItems(withMeasures.state, H.TODAY).find((i) => i.id === 'm1')!.measure!;
    const out = render(withMeasures, {}, MeasureDialog as never, {
      measure: m,
      svcs,
      names,
      onSave: async () => true,
      onClose: () => {},
    });
    expect(out).toContain('Μέτρο «Μητέρα ανηλίκου»');
    expect(out).toContain('value="Μητέρα ανηλίκου"');
    expect(out).toContain(
      'Έτσι θα δουλεύει: όποιος έχει «Μητέρα ανηλίκου» δεν μπαίνει σε 24ωρες υπηρεσίες ούτε σε υπηρεσίες σαββάτου και κυριακής, ως τη μέρα που θα γράψεις για κάθε στέλεχος. Η εφαρμογή σε ειδοποιεί 30 μέρες πριν λήξει.',
    );
    expect(out).toContain('Ειδοποίηση πριν λήξει');
  });
  it('«+ Βάλε στέλεχος»: the member choice and the days; a built-in measure shows its own fields', () => {
    const items = measureItems(withMeasures.state, H.TODAY);
    const people = withMeasures.state.cadreList.filter((c) => c.active);
    const props = (id: string) => ({
      item: items.find((i) => i.id === id)!,
      today: H.TODAY,
      choices: people,
      svcs,
      onSave: async () => true,
      onClose: () => {},
    });
    const own = render(withMeasures, {}, MemberMeasureDialog as never, props('m1'));
    expect(own).toContain('Μητέρα ανηλίκου · νέο στέλεχος');
    for (const t of ['Στέλεχος', 'Από', 'Έως', 'Αιτία (προαιρετικά)']) expect(own).toContain(t);
    const only = render(withMeasures, {}, MemberMeasureDialog as never, props('b:only'));
    expect(only).toContain('Μόνο στις υπηρεσίες');
    expect(only).not.toContain('>Από<');
    expect(render(withMeasures, {}, MemberMeasureDialog as never, props('b:noDow'))).toContain('Μέρες που δεν θέλει');
  });
});
