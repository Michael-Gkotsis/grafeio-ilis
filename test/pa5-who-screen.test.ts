// PA.5 «Ποιος κάνει τι» of the cadre: the screen (nav param cpart=who), its filters, and the read-only office. Fake names only.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { dutyPartOf, DUTY_PARTS } from '../src/renderer/pages/cadre/ui/CadreAltView';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { apply, type Command } from '../src/shared/commands';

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
    { id: 'g2', name: 'Λ/Υ', services: [{ id: 's3', name: 'Λ/Υ', short: 'ΛΥ', perDay: 1, h24: false, hkCol: '' }] },
  ],
} as unknown as CadreDutyCfg;
let world: H.World;
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: H.TODAY, newId: () => 'y' + ++n }).state;
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');
const draw = (w: H.World, params: Record<string, unknown>, sc?: ScopeValue) =>
  flat(
    H.renderIn(
      w,
      'cadre',
      { cview: 'duty', cpart: 'who', ...params },
      sc ? createElement(ScopeCtx.Provider, { value: sc }, createElement(CadreScreen)) : createElement(CadreScreen),
    ),
  );

beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  const base = await H.makeWorld();
  let s = run(base.state, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δ' });
  const [a, b] = s.cadreList.filter((c) => c.active);
  s = run(s, { t: 'setCadreDutyOf', cid: a.id, person: { group: 'g1', more: ['g2'], noDow: [6, 0] } });
  s = run(s, { t: 'setCadreDutyOf', cid: b.id, person: { group: 'g1', skip: ['s2'], no24: { until: '2027-01-31' } } });
  world = { ...base, state: s, store: { ...base.store, state: s } };
});

describe('Στελέχη › Υπηρεσίες στελεχών › Ποιος κάνει τι', () => {
  it('the part is the second of the switch; an unknown value is the month', () => {
    expect(DUTY_PARTS.map((p) => p.value)).toEqual(['month', 'check', 'who', 'groups', 'limits', 'si']);
    expect(dutyPartOf('who')).toBe('who');
    expect(dutyPartOf('zz')).toBe('month');
    expect(draw(world, {})).toContain('Ποιος κάνει τι</button>');
  });
  it('the bar, the columns, the bands, the cells, the days and the note', () => {
    const out = draw(world, {});
    expect(out).toContain('placeholder="Γράψε επώνυμο…"');
    expect(out).toContain('Μόνο με');
    expect(out).toContain('Ευεργετικά Μέτρα…');
    for (const h of ['Στέλεχος', 'Καμία', 'Ευεργετικά μέτρα', 'Όριο', 'Μέρες', 'ΑΥΔΜ', 'ΕΠΟΠ', 'ΛΥ', '24ω'])
      expect(out, h).toContain(h);
    expect(out).toContain('Αξιωματικοί υπηρεσίας · 2');
    expect(out).toContain('Λ/Υ · 1');
    expect(out).toContain('cwho__cell cwho__cell--measure'); // the second member: «Όχι 24ωρες» on ΑΥΔΜ
    expect(out).toContain('cwho__cell cwho__cell--no'); // and «Όχι» on ΕΠΟΠ
    expect(out).toContain('cwho__cell cwho__cell--none'); // «—»
    expect(out).toContain('Όχι 24ωρες · 31/01'); // the chip
    expect(out).toContain('cwho__day is-off'); // Saturday and Sunday of the first member
    expect(out).toContain('«—» = δεν είναι σε αυτή την ομάδα.');
  });
  it('the filters: the group and «Μόνο με μέτρα»', () => {
    expect(draw(world, { cwg: 'g2' })).not.toContain('Αξιωματικοί υπηρεσίας · ');
    const only = draw(world, { cwm: '1' });
    expect(only).toContain('Αξιωματικοί υπηρεσίας · 2'); // the first has «Όχι κάποιες μέρες», the second «Όχι 24ωρες»
    expect(draw(world, { cwq: 'ΖΖΖΖ' })).toContain('Κανένα στέλεχος δεν ταιριάζει με την αναζήτηση.');
  });
  it('a read-only office (child office, «Όλη η Μονάδα») gets text and no writing control; the own office has them', () => {
    const child = { id: 'c1', level: 'company', name: '1ος Λόχος' } as ScopeValue['office'];
    const scope = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({
      office,
      all,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
    });
    const own = draw(world, {}, scope(null, null));
    expect(own).toContain('<button type="button" class="cwho__day');
    expect(own).toContain('<button type="button" class="cwho__cell cwho__cell--yes');
    for (const sc of [scope(child, null), scope(null, [child as never])]) {
      const out = draw(world, {}, sc);
      expect(out).not.toContain('<button type="button" class="cwho__day');
      expect(out).not.toMatch(/<button[^>]*cwho__cell--(yes|no)/);
      expect(out).toContain('disabled');
      expect(out).toContain('Αξιωματικοί υπηρεσίας · 2');
    }
  });
});
