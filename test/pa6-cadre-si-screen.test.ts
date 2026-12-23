// PA.6a «Σ.Ι. και καταστάσεις» of the cadre: the screen (nav param cpart=si, csiv), the empty states and the read-only office. Fake names only.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { dutyPartOf, DUTY_PARTS } from '../src/renderer/pages/cadre/ui/CadreAltView';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { apply, type Command } from '../src/shared/commands';
import { setCell } from '../src/core/cadre/cadreWhoRules';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const CFG = {
  groups: [
    {
      id: 'g1',
      name: 'Αξιωματικοί υπηρεσίας',
      services: [
        { id: 's1', name: 'Αξιωματικός ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' },
        { id: 's2', name: 'Επόπτης', short: 'ΕΠΟΠ', perDay: 1, h24: false, hkCol: '' },
      ],
    },
  ],
} as unknown as CadreDutyCfg;
let world: H.World;
let bare: H.World;
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: H.TODAY, newId: () => 'y' + ++n }).state;
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');
const draw = (w: H.World, params: Record<string, unknown>, sc?: ScopeValue) =>
  flat(
    H.renderIn(
      w,
      'cadre',
      { cview: 'duty', cpart: 'si', ...params },
      sc ? createElement(ScopeCtx.Provider, { value: sc }, createElement(CadreScreen)) : createElement(CadreScreen),
    ),
  );

beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  const base = await H.makeWorld();
  bare = base;
  let s = run(base.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  const a = s.cadreList.filter((c) => c.active)[0];
  s = run(s, { t: 'saveCadre', cadre: { ...a, si: 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' } });
  s = run(s, { t: 'setCadreWho', cadreWho: setCell(undefined, 'si', 'Ι3 ΧΩΡΙΣ ΟΠΛΟ', 's2', false) });
  world = { ...base, state: s, store: { ...base.store, state: s } };
});

describe('Στελέχη › Υπηρεσίες στελεχών › Σ.Ι. και καταστάσεις', () => {
  it('the part is the last of the switch; an unknown value is the month', () => {
    expect(DUTY_PARTS.map((p) => p.value)).toEqual(['month', 'check', 'who', 'groups', 'limits', 'si']);
    expect(dutyPartOf('si')).toBe('si');
    expect(dutyPartOf('zz')).toBe('month');
    expect(draw(world, {})).toContain('Σ.Ι. και καταστάσεις</button>');
  });
  it('the two tables, the counts, the cells, the buttons and the notes', () => {
    const out = draw(world, {});
    for (const t of [
      'Σ.Ι.: σε ποιες υπηρεσίες μπαίνει',
      'Καταστάσεις: σε ποιες υπηρεσίες μπαίνουν',
      '1 στέλεχος έχει Σ.Ι.',
      'Ι3 ΧΩΡΙΣ ΟΠΛΟ',
      'ΑΥΔΜ',
      'ΕΠΟΠ',
      'Ελεύθερος υπηρεσίας',
      'Όλες «Ναι»',
      'Όπως τα έφερε η εφαρμογή',
      'Οι καταστάσεις έρχονται από τα Ιατρικά',
      'Κενό = κανένας περιορισμός, όπως σήμερα.',
    ])
      expect(out, t).toContain(t);
    expect(out).toContain('1 στέλεχος</small>');
    expect(out).toContain('csi__cell csi__cell--no'); // «Όχι»
    expect(out).toContain('<button type="button" class="csi__cell"'); // «Ναι»
  });
  it('«Με λόγια»: one sentence for each row, equal rows joined', () => {
    const out = draw(world, { csiv: 'words' });
    expect(out).toContain('Μόνο: ΑΥΔΜ.');
    expect(out).toContain('<b>Ι3 ΧΩΡΙΣ ΟΠΛΟ</b>');
    expect(out).toContain('Κάνει όλες τις υπηρεσίες.');
    expect(out).toContain('Καμία υπηρεσία.'); // the statuses
    expect(out).not.toContain('csi__table');
  });
  it('no member has a Σ.Ι.: the line says where to write it; no services: one empty-state line', () => {
    const none = { ...world.state, cadreList: world.state.cadreList.map((c) => ({ ...c, si: undefined })) };
    expect(draw({ ...world, state: none, store: { ...world.store, state: none } }, {})).toContain(
      'Κανένα στέλεχος δεν έχει Σ.Ι. Γράψε το στην καρτέλα του στελέχους.',
    );
    const out = draw(bare, {});
    expect(out).toContain('Δεν υπάρχουν υπηρεσίες στελεχών. Φτιάξε τες στο «Ομάδες και υπηρεσίες».');
    expect(out).not.toContain('csi__table');
  });
  it('a read-only office gets text and no button; the own office has them', () => {
    const child = { id: 'c1', level: 'company', name: '1ος Λόχος' } as ScopeValue['office'];
    const scope = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({
      office,
      all,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
    });
    expect(draw(world, {}, scope(null, null))).toContain('<button type="button" class="csi__cell');
    for (const sc of [scope(child, null), scope(null, [child as never])]) {
      const out = draw(world, {}, sc);
      expect(out).not.toMatch(/<button[^>]*csi__cell/);
      expect(out).not.toContain('Όλες «Ναι»');
      expect(out).toContain('Ι3 ΧΩΡΙΣ ΟΠΛΟ');
    }
  });
});
