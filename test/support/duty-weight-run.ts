// `setRules` with weights, for test/duty-weight.test.ts.
import { expect } from 'vitest';
import { apply as run } from '../../src/shared/commands';
import { everyBlock } from '../../src/core/model/settingsAccess';
import type { AppState } from '../../src/shared/domain';
import { fakeState } from '../fixtures';

const CTX = { today: '2026-10-01', newId: () => 'w1' };

export function apply(s: AppState, weights: Record<string, number>, weigh: boolean): AppState {
  const rules = { ...s.rules, weigh: weigh || undefined } as AppState['rules'];
  return run(s, { t: 'setRules', rules, text: 'βάρος', weights }, CTX).state;
}

export function undoCheck(): void {
  const s = fakeState(10);
  const r = run(
    s,
    { t: 'setRules', rules: { ...s.rules, weigh: true }, text: 'βαριές υπηρεσίες', weights: { mg: 1.5 } },
    CTX,
  );
  expect(r.text).toContain('βαριές υπηρεσίες · Βάρος: Μαγειρεία');
  expect(r.text).toContain('1,5');
  const mg = (st: AppState) => everyBlock(st.settings).filter((b) => b.id === 'mg');
  expect(mg(r.state).every((b) => b.weight === 1.5)).toBe(true);
  const back = run(r.state, { t: 'setRules', rules: r.state.rules, text: '', weights: { mg: 1 } }, CTX).state;
  expect(mg(back).some((b) => 'weight' in b)).toBe(false);
  expect(() => run(s, { t: 'setRules', rules: s.rules, text: '', weights: { mg: 6 } }, CTX)).toThrow('0,5 έως 5');
}
