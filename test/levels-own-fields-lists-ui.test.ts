// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.8 K6: the filter dialog «+ μόνο…» of «Αναλύσεις» lists the own person fields under «Δικά μου πεδία»; not in «Όλη η Μονάδα».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState } from '../src/core/model/state';
import type { Query } from '../src/core/analytics/types';
import { StoreCtx } from '../src/renderer/shared/model';
import { FilterDialog } from '../src/renderer/pages/analyses/ui/FilterDialog';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
beforeAll(() => { (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
afterEach(() => { if (root) act(() => root!.unmount()); root = null; document.body.innerHTML = ''; });

const fld: OwnField = { id: 'f1', desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', vals: {} };
const q: Query = { source: 'people', range: { from: '2026-12-01', to: '2026-12-16' }, measure: { kind: 'count' } };
async function open(all: boolean) {
  const store: any = { state: { ...emptyState(), ownFields: [fld] }, today: '2026-12-16' };
  const host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(FilterDialog, { m: { scope: 'own', all, q } as never, onClose() {}, onFilter() {} }))); });
  return document.body.textContent ?? '';
}
describe('«+ μόνο…»', () => {
  it('shows the group and the field in an office', async () => { const t = await open(false); expect(t).toContain('Δικά μου πεδία'); expect(t).toContain('Ταυτότητα'); });
  it('shows neither in «Όλη η Μονάδα»', async () => { const t = await open(true); expect(t).not.toContain('Δικά μου πεδία'); expect(t).not.toContain('Ταυτότητα'); });
});
