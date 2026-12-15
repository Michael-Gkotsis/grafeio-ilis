// PR 2.18 (P-030): the members of a cadre group from one list, the words of the limits, the delete hint only when duties are
// hidden, and the limit field of a service. Fake names only.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { dutyCfgOf, personOf } from '../src/shared/cadreDuty';
import { memberIds, memberLine, memberRows } from '../src/renderer/features/cadre-duty-set/model/groupMembers';
import { serviceSentence } from '../src/renderer/features/cadre-duty-set/model/cadreDutyView';
import { CadreDutyCard } from '../src/renderer/features/cadre-duty-set/ui/CadreDutyCard';
import { fakeState } from './fixtures';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-17', newId: () => 'g' + ++n }).state;
const CFG: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'g1',
      name: 'ΟΜΑΔΑ Α',
      services: [{ id: 's1', name: 'Υπηρεσία Α', short: 'ΥΑ', perDay: 1, h24: true, hkCol: '' }],
    },
    {
      id: 'g2',
      name: 'ΟΜΑΔΑ Β',
      services: [{ id: 's2', name: 'Υπηρεσία Β', short: 'ΥΒ', perDay: 1, h24: true, hkCol: '' }],
    },
  ],
};
function base(): AppState {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
  for (let i = 0; i < 4; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΕΠΩΝΥΜΟ' + i, first: 'ΟΝΟΜΑ' + i } });
  return s;
}

describe('setCadreGroup', () => {
  it('puts exactly the ticked members in the group, keeps their other options, one command', () => {
    let s = base();
    const [a, b, c, d] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreDutyOf', cid: a, person: { group: 'g1', limit: 5 } });
    s = run(s, { t: 'setCadreDutyOf', cid: b, person: { group: 'g2' } });
    s = run(s, { t: 'setCadreGroup', gid: 'g1', cids: [b, c] });
    expect(personOf(s, a)).toEqual({ limit: 5 });
    expect(personOf(s, b).group).toBe('g1');
    expect(personOf(s, c).group).toBe('g1');
    expect(personOf(s, d)).toEqual({});
  });
  it('refuses an unknown group, an unknown member and a list that changes nothing', () => {
    const s = base();
    expect(() => run(s, { t: 'setCadreGroup', gid: 'zz', cids: [] })).toThrow();
    expect(() => run(s, { t: 'setCadreGroup', gid: 'g1', cids: ['nope'] })).toThrow();
    expect(() => run(s, { t: 'setCadreGroup', gid: 'g1', cids: [] })).toThrow();
  });
});

describe('the rows of the list', () => {
  it('ticks the members of the group and names the other group of the rest', () => {
    let s = base();
    const [a, b] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreDutyOf', cid: a, person: { group: 'g1' } });
    s = run(s, { t: 'setCadreDutyOf', cid: b, person: { group: 'g2' } });
    const rows = memberRows(s, 'g1');
    expect(rows).toHaveLength(4);
    expect(rows.find((r) => r.id === a)).toMatchObject({ in: true, other: '' });
    expect(rows.find((r) => r.id === b)).toMatchObject({ in: false, other: 'ΟΜΑΔΑ Β' });
    const t = memberIds(new Set([a]), b);
    expect([...t].sort()).toEqual([a, b].sort());
    expect(memberIds(t, a).has(a)).toBe(false);
    expect(memberLine(rows, t)).toBe('2 στελέχη στην ομάδα · 1 έρχεται από άλλη ομάδα');
    expect(memberLine(rows, new Set([a]))).toBe('1 στέλεχος στην ομάδα');
  });
});

describe('the card', () => {
  let world: H.World;
  const card = (w: H.World) =>
    H.renderIn(w, 'templates', { tab: 'cadreDuty' }, createElement(CadreDutyCard as ComponentType<object>)).replace(
      /\s*\n\s*/g,
      '',
    );
  beforeAll(async () => {
    H.quietKnownWarnings();
    H.installBrowserStubs();
    H.freezeClock();
    world = await H.makeWorld();
  });
  const make = (duties: AppState['cadreDuties']): H.World => {
    const state = { ...world.state, settings: { ...world.state.settings, cadreDuty: CFG }, cadreDuties: duties };
    return { ...world, state, store: { ...world.store, state } };
  };
  it('says the delete hint only when duties of the service are already in the schedule', () => {
    const hint = 'δεν σβήνονται, αλλά δεν θα φαίνονται';
    expect(card(make([]))).not.toContain(hint);
    expect(card(make([{ id: 'd1', date: '2026-11-12', svc: 's1', cid: 'x' }]))).toContain(hint);
  });
  it('has the list button, the limit field and the words of the fields', () => {
    const out = card(make([]));
    expect(out).toContain('Ποιοι είναι στην ομάδα…');
    expect(out).toContain('Όριο τον μήνα για αυτή την υπηρεσία');
    expect(out).toContain('Τα γράμματα που γράφονται στο κελί του προγράμματος');
    expect(out).toContain('Βασικό όριο: πόσες υπηρεσίες τον μήνα κανονικά. Έξτρα:');
  });
});

describe('the sentence of a service with an own limit', () => {
  it('says «ως 6 τον μήνα»', () => {
    const v = dutyCfgOf({
      cadreDuty: {
        ...CFG,
        groups: [{ ...CFG.groups![0], services: [{ ...CFG.groups![0].services[0], limit: 6 }] }],
      } as CadreDutyCfg,
    }).groups[0].services[0];
    expect(serviceSentence(v, '')).toBe('Κωδικός ΥΑ · 1 άτομο τη μέρα · 24ωρη · κάθε μέρα · ως 6 τον μήνα');
  });
});
