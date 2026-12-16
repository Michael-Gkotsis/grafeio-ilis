// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.4b (mockup C9): the question of «Διαγραφή της υπηρεσίας…» says what happens on each paper and offers «Κράτα τις γραμμές
// κενές». Fake data only.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply } from '../src/core/commands';
import type { Command, Ctx } from '../src/core/commands/types';
import { blocksOf } from '../src/core/model/settingsAccess';
import type { AppState } from '../src/core/model/state';
import { DelServiceDialog } from '../src/renderer/pages/guard/ui/setup/DelServiceDialog';
import { fakeState } from './fixtures';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

let seq = 0; const ctx: Ctx = { today: '2026-12-15', newId: () => 'q' + ++seq };
/** A new service «Πύλη» with one seat cell on a row of the unit's file and one copy of rows the app added for it. */
function world(): { s: AppState; id: string } {
  const s0 = apply(fakeState(20), { t: 'addBlock', phase: 'sven', name: 'Πύλη', kind: 'other', armed: false, n: 1, hrs: '24ωρη' } as Command, ctx).state;
  const b = blocksOf(s0.settings, 'sven').find((x) => x.name === 'Πύλη')!;
  const map = { id: 'm1', kind: 'services', phase: 'sven', name: 'ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ', sheet: 'ΚΥ', hash: 'h', done: true,
    slots: [{ ref: 'A7', t: 'seat', k: b.posts[0].k, part: 'who' }], ops: [{ t: 'copy', r: 10, n: 2, to: 13, svc: 'blk:' + b.id }] };
  return { s: { ...s0, settings: { ...s0.settings, cellMaps: [map] as never } }, id: b.id };
}
async function show(s: AppState, id: string) {
  const answers: boolean[] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(DelServiceDialog, { state: s, phase: 'sven', id, name: 'Πύλη', today: '2026-12-15', onCancel() {}, onDelete: (keep: boolean) => answers.push(keep) })); });
  return answers;
}
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement;

describe('PC.4b: η ερώτηση της διαγραφής', () => {
  it('λέει τι γίνεται σε κάθε χαρτί: το έντυπο της εφαρμογής και το Excel της μονάδας', async () => {
    const { s, id } = world();
    const answers = await show(s, id);
    expect(text()).toContain('Διαγραφή της υπηρεσίας «Πύλη»');
    expect(text()).toContain('Από αύριο Τετ 16/12 η υπηρεσία φεύγει');
    expect(text()).toContain('έντυπο της εφαρμογής');
    expect(text()).toContain('ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ · Excel της μονάδας');
    expect(text()).toContain('2 γραμμές φεύγουν (τις είχε βάλει η εφαρμογή)');
    expect(text()).toContain('Η γραμμή 7 είναι του αρχείου: κρύβεται, δεν σβήνεται');
    await act(async () => { btn('Διαγραφή').click(); });
    expect(answers).toEqual([false]);
  });
  it('«Κράτα τις γραμμές κενές»: όλα τα χαρτιά κρατούν τις γραμμές και η απάντηση είναι keep', async () => {
    const { s, id } = world();
    const answers = await show(s, id);
    const radios = [...document.body.querySelectorAll('input[name="delsvc-rows"]')] as HTMLInputElement[];
    expect(radios).toHaveLength(2); expect(radios[0].checked).toBe(true);
    await act(async () => { radios[1].click(); });
    expect(text()).not.toContain('φεύγουν (τις είχε βάλει');
    expect(text().match(/Οι γραμμές μένουν κενές στο χαρτί/g)).toHaveLength(2);
    await act(async () => { btn('Κράτα κενές').click(); });
    expect(answers).toEqual([true]);
  });
  it('χωρίς χάρτη της μονάδας: μόνο το έντυπο της εφαρμογής', async () => {
    const { s, id } = world();
    await show({ ...s, settings: { ...s.settings, cellMaps: [] } }, id);
    expect(text()).not.toContain('Excel της μονάδας');
    expect(text()).toContain('1 γραμμή φεύγει');
  });
});
