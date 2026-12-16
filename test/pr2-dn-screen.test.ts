// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// PR2 (Michael 7/12, P-178): η οθόνη «Χάρτης…» ρωτά όταν οι ΔΝ είναι και στη λίστα «Εξοδούχοι», και η φόρμα «Άτομο λίστας» προτείνει πρώτα «Εξοδούχοι χωρίς ΔΝ».
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { fakeState } from './fixtures';
import { listGroups } from '../src/core/excel-in/cellMapLists';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { Summary } from '../src/renderer/features/cell-map/ui/Summary';
import { ListForm } from '../src/renderer/features/cell-map/ui/ListForm';
import { StoreCtx } from '../src/renderer/shared/model';
import type { Draft } from '../src/renderer/features/cell-map/model/draft';

const list = (ref: string, state: string): MapSlot => ({ ref, t: 'list', state, i: 0, part: 'name' });
const s = fakeState(10);
const html = (el: React.ReactElement) => renderToString(React.createElement(StoreCtx.Provider, { value: { state: s, today: '2026-11-16' } as never }, el)).replace(/<!-- -->/g, '');
const sum = (d: Draft, setDn = () => {}) => html(React.createElement(Summary as never, { svcs: [], d, check: { noCell: [], noSeat: [] }, acceptAll() {}, setSkip() {}, pickSvc() {}, outs: true, setDn } as never));

describe('P-178: οθόνη', () => {
  const both = [list('A5', 'out:OUT'), list('F5', 'out:DN')];
  it('η ερώτηση με τα δύο κουμπιά· χωρίς δύο λίστες ή με απάντηση δεν φαίνεται', () => {
    const a = sum({ slots: both, props: [], skip: [] });
    expect(a).toContain('Οι ΔΝ είναι και στη λίστα «Εξοδούχοι»'); expect(a).toContain('Θες «Εξοδούχοι χωρίς ΔΝ»;'); expect(a).toContain('Ναι, άλλαξέ τη'); expect(a).toContain('Όχι, να είναι και στις δύο');
    expect(sum({ slots: both, props: [], skip: [], dnBoth: true })).not.toContain('Ναι, άλλαξέ τη');
    expect(sum({ slots: [both[0]], props: [], skip: [] })).not.toContain('Ναι, άλλαξέ τη');
  });
  it('«Άτομο λίστας»: με ΔΝ λίστα στο φύλλο η πρώτη επιλογή είναι «Εξοδούχοι χωρίς ΔΝ»', () => {
    const groups = listGroups(s.settings);
    const shown = (slots: MapSlot[]) => /<label class="cmap__statename"><input[^>]*checked=""[^>]*\/>([^<]*)</.exec(html(React.createElement(ListForm, { slots, refs: ['A5'], groups, apply() {} })))![1];   // PC.3: the ticked state of the tick list
    expect(shown([list('F5', 'out:DN'), list('A9', 'out:OUT')])).toBe('Εξοδούχοι χωρίς ΔΝ');
    expect(shown([list('A9', 'out:OUT')])).toBe('Εξοδούχοι');
    expect(shown([list('F5', 'out:DN')])).toBe('Διανυκτερεύοντες (ΔΝ)');   // the next column of the list the user put last
  });
});
