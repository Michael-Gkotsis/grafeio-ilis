// @vitest-environment jsdom
// The form of a service of στελέχη with «Ζητά από τα δικά μου πεδία»: the row sentence, the editor, what «Αποθήκευση»
// stores and when it is closed. Only fake names.
// biome-ignore-all format: dense test code, one line per check
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/core/model/state';
import type { BlockNeed } from '../src/core/model/duty';
import type { OwnField } from '../src/core/model/ownField';
import { CadreDutyCard } from '../src/renderer/features/cadre-duty-set';
import { btn, click, mount, text, unmount, $, write } from './support/own-mount';
import { fakeState } from './fixtures';

afterEach(unmount);

const field: OwnField = { id: 'f1', desk: 'main', name: 'Δίπλωμα', kind: 'list', items: ['Γ', 'Δ'], who: 'c', vals: {} };
const NEED: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'any', v: ['Γ'] } }] };
const state = (need?: BlockNeed, fields: OwnField[] = [field]): AppState => {
  const s = fakeState(5);
  const svc = { id: 'a', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '', ...(need ? { need } : {}) };
  return { ...s, ownFields: fields, settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g', name: 'Ομάδα', services: [svc] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } }, rest: 1, carry: true, fairHol: true } } };
};
const card = () => React.createElement(CadreDutyCard);

describe('the form of a service of στελέχη', () => {
  it('with no field for στελέχη nothing new is drawn', async () => {
    await mount(card(), state(undefined, []));
    expect(text()).not.toContain('Ζητά από τα δικά μου πεδία');
    unmount();
    await mount(card(), state(undefined, [{ ...field, who: 'p' }]));
    expect(text()).not.toContain('Ζητά από τα δικά μου πεδία');
  });
  it('the row sentence says the rule and the editor shows it', async () => {
    await mount(card(), state(NEED));
    expect(text()).toContain('Δίπλωμα: Γ · αυστηρά');
    expect(text()).toContain('Ζητά από τα δικά μου πεδία');
  });
  it('«Αποθήκευση» keeps the rule when another thing of the service changes', async () => {
    const runs: Command[] = [];
    await mount(card(), state(NEED), runs);
    await write($<HTMLInputElement>('#sv-n-a'), 'ΑΥΔΜ 2');
    await click(btn('Αποθήκευση'));
    expect(runs).toHaveLength(1);
    expect((runs[0] as { settings: { cadreDuty: { groups: { services: { need?: BlockNeed }[] }[] } } }).settings.cadreDuty.groups[0].services[0].need).toEqual(NEED);
  });
  it('a rule that is not ready closes «Αποθήκευση» and says why', async () => {
    const runs: Command[] = [];
    await mount(card(), state({ list: [{ k: 'of:f1', rule: { op: 'any' } }] }), runs);
    await write($<HTMLInputElement>('#sv-n-a'), 'ΑΥΔΜ 2');
    expect(text()).toContain('«ΑΥΔΜ 2»: Συμπλήρωσε τον όρο «Δίπλωμα»');
    expect(btn('Αποθήκευση').disabled).toBe(true);
    await click(btn('Αποθήκευση'));
    expect(runs).toEqual([]);
  });
});
