// @vitest-environment jsdom
// Θάλαμοι on the cards (step 4b): the rows and their links, the switch «Μένει στη μονάδα», the line of the soldier form and
// the beds in the step «Θάλαμοι» of «Νέα ΕΣΣΟ…». With no stored plan nothing of it is drawn.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AppState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { PlaceRows } from '../src/renderer/entities/room-place';
import { LivesInRow } from '../src/renderer/widgets/cadre-sheet/ui/LivesInRow';
import { RoomField } from '../src/renderer/features/person-edit/ui/RoomField';
import { RoomsStep } from '../src/renderer/pages/settings/ui/sections/NewEssoRooms';
import type { WizardModel } from '../src/renderer/pages/settings/ui/sections/wizardModel';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { cadre, roomPlan, world } from './support/room-world';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLElement;
const commands: Command[] = [];
const went: unknown[] = [];

function state(): AppState {
  const plan = roomPlan('r1', 1, 1, 0);
  plan.items[0].slots = [{ who: ['p:1'] }, {}];
  return world([1, 1], { cadreList: [cadre('k')], roomPlans: [plan] });
}

async function draw(s: AppState, el: React.ReactElement, scope?: Partial<ScopeValue>) {
  const store = {
    state: s,
    today: '2027-01-01',
    run: async (c: Command) => void commands.push(c),
  } as unknown as StoreValue;
  const nav = { go: (...a: unknown[]) => went.push(a), params: {} } as unknown as Nav;
  let tree: React.ReactElement = React.createElement(
    StoreCtx.Provider,
    { value: store },
    React.createElement(NavCtx.Provider, { value: nav }, el),
  );
  if (scope) tree = React.createElement(ScopeCtx.Provider, { value: scope as ScopeValue }, tree);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(tree));
}
afterEach(async () => {
  await act(async () => root?.unmount());
  host.remove();
  commands.length = went.length = 0;
});

describe('the cards', () => {
  it('«Κρεβάτι» is a link: the card closes, then the drawing opens with him chosen', async () => {
    let left = 0;
    await draw(state(), React.createElement(PlaceRows, { who: 'p:1', onLeave: () => left++ }));
    expect(host.textContent).toBe('Κρεβάτι1 άνω (1Α)');
    await act(async () => host.querySelector('button')!.click());
    expect(left).toBe(1);
    expect(went[0]).toEqual(['rooms', { rmId: 1, rmWho: 'p:1', rmTab: undefined, rmDraw: undefined }]);
  });
  it('with no stored plan neither row nor switch is drawn', async () => {
    const s = { ...state(), roomPlans: undefined };
    await draw(
      s,
      React.createElement(
        'dl',
        null,
        React.createElement(PlaceRows, { who: 'p:1', onLeave: () => {} }),
        React.createElement(LivesInRow, { c: s.cadreList[0] }),
      ),
    );
    expect(host.innerHTML).toBe('<dl></dl>');
  });
  it('«Μένει στη μονάδα»: one press, one command', async () => {
    const s = state();
    await draw(s, React.createElement(LivesInRow, { c: s.cadreList[0] }));
    expect(host.textContent).toBe('Μένει στη μονάδαΌχι');
    await act(async () => host.querySelector('input')!.click());
    expect(commands).toEqual([{ t: 'setLivesIn', cids: ['k'], on: true }]);
  });
});

describe('the soldier form', () => {
  it('says that the bed gets free when the θάλαμος changes', async () => {
    await draw(state(), React.createElement(RoomField, { id: 'r', pid: 1, value: 2, onChange: () => {} }));
    expect(host.querySelector('.field__help')!.textContent).toBe('Το κρεβάτι 1Α στον Θάλαμο 1 ελευθερώνεται.');
  });
  it('says nothing for the same θάλαμος or for a new soldier', async () => {
    await draw(state(), React.createElement(RoomField, { id: 'r', pid: 1, value: 1, onChange: () => {} }));
    expect(host.querySelector('.field__help')).toBeNull();
  });
});

describe('«Νέα ΕΣΣΟ…» › «Θάλαμοι»', () => {
  it('a drawn θάλαμος shows its beds with «από την κάτοψη», the others keep their field', async () => {
    const s = state();
    const m = {
      state: s,
      settings: s.settings,
      men: [],
      pick: {},
      beds: {},
      stay: new Set<number>(),
      note: '',
      setPick() {},
      setNote() {},
      setBeds() {},
    } as unknown as WizardModel;
    await draw(s, React.createElement(RoomsStep, { m }));
    const rows = [...host.querySelectorAll('tbody tr')];
    expect(rows[0].textContent).toContain('2 από την κάτοψη');
    expect(rows[0].querySelector('input')).toBeNull();
    expect(rows[1].querySelector('input')).not.toBeNull();
  });
});
