// The rule of the closed functions (renderer/shared/lib/functions.ts): set-ups, sides, status pages, the switches and the
// question of «Στρατιώτες».
import { describe, expect, it } from 'vitest';
import type { TypeKey } from '../src/core/model/status';
import {
  SETUPS,
  STATUS_FNS,
  cadreAbsFn,
  closesWith,
  fnNext,
  fnShown,
  fnsNext,
  setupHide,
  setupOf,
  sideShown,
  sidesOf,
  statusFn,
} from '../src/renderer/shared/lib/functions';
import { scopeHide } from '../src/renderer/app/scopeModel';
import { HIDE_V2, isShown } from '../src/renderer/shared/lib/shown';

const set = (id: (typeof SETUPS)[number]['id']) => ({ hide: setupHide(id) });
const open = (st: { hide: string[] }) =>
  ['home', 'people', 'people.list', 'people.cal', 'cadre', 'guard', 'outs', 'strength', 'hkai', ...STATUS_FNS]
    .concat(['ends', 'reports', 'analyses', 'hd', 'weapons', 'vehicles', 'notes', 'exchange', 'guide', 'history'])
    .filter((f) => fnShown(st, f));

describe('set-ups', () => {
  it('«Όλα» is the empty list, and every set-up is found again', () => {
    expect(setupHide('all')).toEqual([]);
    for (const s of SETUPS) expect(setupOf(set(s.id))).toBe(s.id);
    expect(setupOf({})).toBe('all');
    expect(setupOf({ hide: ['@2', 'notes'] })).toBeNull();
  });

  it('open the functions of rule 11', () => {
    expect(open(set('cadre'))).toEqual(
      [
        'home',
        'cadre',
        'strength',
        'records.med',
        'records.pun',
        'records.leave',
        'records.kin',
        'ends',
        'reports',
      ].concat(['analyses', 'notes', 'guide', 'history']),
    );
    expect(open(set('guard'))).toEqual([
      'home',
      'people',
      'people.list',
      'guard',
      'records.med',
      'records.leave',
      'notes',
      'guide',
      'history',
    ]);
    expect(open(set('weapons'))).toEqual(['home', 'people', 'people.list', 'weapons', 'notes', 'guide', 'history']);
    expect(isShown(set('people'), 'cadre')).toBe(false);
    expect(isShown(set('people'), 'guard')).toBe(true);
  });
});

describe('sides', () => {
  it('limits the mixed screens only, and not when both are closed', () => {
    expect(sidesOf({})).toBe('all');
    expect(sidesOf({ hide: ['@2', 'people'] })).toBe('c');
    expect(sidesOf({ hide: ['@2', 'cadre'] })).toBe('p');
    expect(sidesOf({ hide: ['@2', 'people', 'cadre'] })).toBe('all');
    expect(sideShown({ hide: ['@2', 'people', 'cadre'] }, 'p')).toBe(true);
    const st = { hide: ['@2', 'people'] };
    expect(fnShown(st, 'records.med', 'p')).toBe(false);
    expect(fnShown(st, 'records.med', 'c')).toBe(true);
    expect(fnShown(st, 'records.med')).toBe(true);
    expect(fnShown(st, 'guard', 'p')).toBe(true);
    expect(fnShown(st, 'outs', 'p')).toBe(true);
  });

  it('reads an old list saved by users', () => {
    // main #421: «Ιατρικά» was a screen
    expect(fnShown({ hide: ['records'] }, 'records.med')).toBe(false);
    expect(fnShown({ hide: ['records'] }, 'records.leave')).toBe(true);
    expect(sidesOf({ hide: ['cadre'] })).toBe('p');
  });
});

describe('the status page of a record', () => {
  const of = (type: TypeKey, kind?: string) => statusFn({ type, kind });
  it('soldiers', () => {
    expect([of('EY'), of('NOS'), of('ADK')]).toEqual(['records.med', 'records.med', 'records.med']);
    expect([of('LEAVE'), of('HON'), of('PUN')]).toEqual(['records.leave', 'records.leave', 'records.pun']);
    expect([of('OUT'), of('DN'), of('APS'), of('KOL')]).toEqual(['outs', 'outs', 'records.kin', 'strength']);
  });
  it('cadre, by the ΗΚΑΙ column', () => {
    expect([cadreAbsFn('ey'), cadreAbsFn('tim'), cadreAbsFn('ka'), cadreAbsFn('fp')]).toEqual([
      'records.med',
      'records.pun',
      'records.leave',
      'records.kin',
    ]);
  });
});

describe('the switches', () => {
  it('closes the five status pages as the whole screen and opens one again', () => {
    const none = fnsNext({}, STATUS_FNS, true);
    expect(none).toEqual(['@2', 'records']);
    const one = fnNext({ hide: none }, 'records.pun', false);
    expect(STATUS_FNS.filter((f) => fnShown({ hide: one }, f))).toEqual(['records.pun']);
  });

  it('asks before «Στρατιώτες» closes, only for what is open', () => {
    expect(closesWith({}, 'people')).toEqual({
      from: ['home', 'rooms', 'strength', 'records.med', 'records.pun', 'records.leave', 'records.kin'].concat([
        'ends',
        'reports',
        'analyses',
      ]),
      ticked: ['guard', 'outs', 'records.req'],
      unticked: ['weapons', 'hkai', 'hd'],
    });
    expect(closesWith({ hide: ['@2', 'guard', 'hd'] }, 'people')?.ticked).toEqual(['outs', 'records.req']);
    expect(closesWith({ hide: ['@2', 'guard', 'outs', 'records.req', 'weapons', 'hkai', 'hd'] }, 'people')).toBeNull();
    expect(closesWith({ hide: ['@2', 'cadre'] }, 'people')).toBeNull();
    expect(closesWith({}, 'cadre')).toBeNull();
  });
});

describe('closed functions: the view of another office', () => {
  it('shows «Υπηρεσίες» read only (step 5 of the totals), and its words follow the functions of the own office', () => {
    const st = { hide: scopeHide({ hide: [] }) };
    expect(isShown(st, 'guard')).toBe(true);
    expect(fnShown(st, 'guard')).toBe(true);
    expect(fnShown(st, 'ends', 'p')).toBe(true);
  });
  it('what the own office closed is closed there too, «Σήμερα» stays', () => {
    const st = { hide: scopeHide({ hide: [HIDE_V2, 'home', 'people', 'guard'] }) };
    expect(isShown(st, 'home')).toBe(true);
    expect(isShown(st, 'people')).toBe(false);
    expect(fnShown(st, 'guard')).toBe(false);
    expect(sidesOf(st)).toBe('c');
  });
});
