// @vitest-environment jsdom
// The first picture of «Υπηρεσίες» does not wait for the reasons («Γιατί: …») and the excluded men.
//
// Purpose: in the first picture each filled seat keeps the room of its line («Γιατί: …») and «Δεν μπαίνουν» only its
//   title; after the next frame both have the same words as the page drawn to text.
// Why: these two reads were a third of the time the screen needed to open on a slow PC.
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { expect, it } from 'vitest';
import { useGuardData } from '../src/renderer/pages/guard/model/useGuardData';
import { excludedOn } from '../src/renderer/pages/guard/model/guardView';
import type { GuardBase } from '../src/renderer/pages/guard/model/useGuardBase';
import { StoreCtx } from '../src/renderer/shared/model';
import { activePeople, whyAll } from '../src/shared/rules';
import * as H from './support/screens-harness';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('the reasons and the excluded men come after the first frame, and are the same', async () => {
  const { state, store } = await H.makeWorld();
  const drawn: ReturnType<typeof useGuardData>[] = [];
  const Probe = () => {
    drawn.push(useGuardData({ state, date: H.TODAY } as GuardBase));
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(createElement(StoreCtx.Provider, { value: store }, createElement(Probe))));
  expect(drawn[0].why).toBeUndefined();
  expect(drawn[0].excluded).toBeNull();

  await act(async () => {
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 20)));
  });
  const last = drawn[drawn.length - 1];
  expect(last.why).toEqual(whyAll(state, H.TODAY));
  expect(Object.keys(last.why ?? {}).length).toBeGreaterThan(0);
  expect(last.excluded).toEqual(excludedOn(state, H.TODAY, activePeople(state)));
  act(() => root.unmount());
});
