// @vitest-environment jsdom
// The list of who goes in, on the form page, follows a table of records: another thing, another condition and another
// «first n» give the new rows at once (the fault: the page kept the rows of before, because only `rec` had changed).
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { recList } from '../src/core/reports/recResolve';
import type { RecDef } from '../src/core/reports/recTypes';
import { usePick } from '../src/renderer/pages/reports/model/usePick';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { Report } from '../src/shared/reports';
import { emptyForm } from './support/rec-paper';
import { TODAY, WHEN, thingsWorld } from './support/tableview-things-world';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

describe('the rows of the form page', () => {
  it('follow the list when only the list changes', () => {
    const state = thingsWorld();
    const seen = { n: -1 };
    const Probe = ({ r }: { r: Report }) => {
      seen.n = usePick(r, TODAY).rows.length;
      return null;
    };
    const form = emptyForm('blank');
    const rowsOf = (rec: RecDef | undefined): number => {
      const probe = createElement(Probe, { r: { ...form, rec } });
      act(() =>
        root?.render(
          createElement(
            StoreCtx.Provider,
            { value: { state, today: TODAY } as never },
            createElement(ToastProvider, null, probe),
          ),
        ),
      );
      return seen.n;
    };
    root = createRoot(document.createElement('div'));
    const people = state.people.filter((p) => p.active).length;
    const rec: RecDef = { v: 1, of: 'soldier', period: { k: 'today' } };
    expect(rowsOf({ ...rec, n: 1 })).toBe(1);
    expect(rowsOf(rec)).toBe(people);
    expect(people).toBeGreaterThan(1);
    expect(rowsOf({ ...rec, of: 'vehicle' })).toBe(
      recList(state, { ...form, rec: { ...rec, of: 'vehicle' } }, TODAY, WHEN).length,
    );
  });
});
