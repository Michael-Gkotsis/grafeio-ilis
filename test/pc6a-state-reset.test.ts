// PC.6a left-over: «Όπως τα έφερε η εφαρμογή» of «ΗΚΑΙ › Στήσιμο › Καταστάσεις».
//
// Purpose: `resetPlan` is null for the default settings, lists every changed state as «name: from → to», removes
//   `typeCols`, `stepCol` and the `col` of own leave kinds, keeps own move reasons and cadre absences, and after a
//   reset the second plan is null again. The button is closed with nothing to reset and opens the question with the lines.
// Does NOT: run the app commands (covered by pc6a-hk-states.test.ts).
// Covering: src/core/hkai/hkStateReset.ts, src/renderer/pages/hkai/ui/setup/StatesReset.tsx.
import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AppState } from '../src/shared/domain';
import { resetPlan } from '../src/core/hkai/hkStateReset';
import { hkFeeds } from '../src/core/hkai/hkStates';
import { StatesReset } from '../src/renderer/pages/hkai/ui/setup/StatesReset';
import type { StatesEdit } from '../src/renderer/pages/hkai/model/useStatesEdit';
import { fakeState } from './fixtures';

const withLists = (s: AppState, lists: NonNullable<AppState['settings']['lists']>): AppState => ({
  ...s,
  settings: { ...s.settings, lists: { ...s.settings.lists, ...lists } },
});
const edit = { reset: async () => true } as unknown as StatesEdit;

describe('resetPlan', () => {
  it('is null for the default settings', () => {
    expect(resetPlan(fakeState(10).settings)).toBeNull();
  });
  it('is null when a stored choice equals the default', () => {
    const s = withLists(fakeState(10), { typeCols: { PUN: 'tim' } });
    expect(resetPlan(s.settings)).toBeNull();
  });
  it('lists each changed state and puts it back', () => {
    const s = withLists(fakeState(10), {
      typeCols: { PUN: 'kin' },
      stepCol: 'ey',
      leaveKinds: { add: [{ name: 'Αιμοδοσίας', col: 'fp' }] },
      moveWhys: { add: [{ name: 'ΜΑΘΗΜΑΤΑ', col: 'ekp' }] },
      cadreAbs: { add: [{ name: 'Εκπαίδευση στελεχών', col: 'ekp' }] },
    });
    const plan = resetPlan(s.settings)!;
    expect(plan.lines.map((l) => l.name).sort()).toEqual(['Αιμοδοσίας', 'Ποινές (κάθε είδος)', 'ΣΤΕΠ (εισαγωγή)']);
    const pun = plan.lines.find((l) => l.name.startsWith('Ποινές'))!;
    expect(pun.from).not.toBe(pun.to);
    expect(plan.lists.typeCols).toBeUndefined();
    expect(plan.lists.stepCol).toBeUndefined();
    expect(plan.lists.leaveKinds?.add?.[0]).toEqual({ name: 'Αιμοδοσίας' });
    // the move reasons and cadre absences stay as the user set them
    expect(plan.lists.moveWhys?.add?.[0].col).toBe('ekp');
    expect(plan.lists.cadreAbs?.add?.[0].col).toBe('ekp');
    const after = { ...s.settings, lists: plan.lists };
    expect(resetPlan(after)).toBeNull();
    expect(hkFeeds(after).find((f) => f.id === 'type:PUN')?.col).toBe('tim');
  });
});

describe('StatesReset', () => {
  it('is closed with nothing to reset and open otherwise', () => {
    const plain = renderToStaticMarkup(h(StatesReset, { settings: fakeState(10).settings, edit }));
    expect(plain).toContain('Όπως τα έφερε η εφαρμογή');
    expect(plain).toMatch(/<button[^>]*disabled[^>]*>/);
    const s = withLists(fakeState(10), { typeCols: { PUN: 'kin' } });
    const open = renderToStaticMarkup(h(StatesReset, { settings: s.settings, edit }));
    expect(open).not.toMatch(/<button[^>]*disabled/);
  });
});
