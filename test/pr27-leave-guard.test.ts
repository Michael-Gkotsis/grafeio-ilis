// PR 2.7 (P-258 P-197 P-131 P-077): one press never loses your changes. Fake names only.
// Covers: the words of the Εξοδούχοι leave question, the screen registering its unsaved changes, the room button next to
// the changes, the 15 s toast, and the Greek name of a form in a settings line.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { formWord } from '../src/core/model/formWords';
import { leaveSave, leaveWords } from '../src/renderer/pages/outs/model/leaveWords';
import { toastMs } from '../src/renderer/shared/ui/Toast';
import { pendingNow } from '../src/renderer/pending';
import { OutsScreen } from '../src/renderer/pages/outs';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { loadWorld, type BehaviourWorld } from './support/behaviour';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
let session: Session | null = null;
beforeAll(async () => {
  bw = await loadWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
});

describe('Εξοδούχοι: αλλαγές που περιμένουν', () => {
  it('the leave question has the three words of Michael', () => {
    const w = leaveWords(13, '2026-01-29');
    expect(w.title).toBe('Έχεις 13 αλλαγές που δεν αποθηκεύτηκαν');
    expect([w.save, w.discard, w.stay]).toEqual(['Αποθήκευση', 'Χωρίς αποθήκευση', 'Μένω εδώ']);
    expect(w.text).toContain('29/01');
    expect(leaveWords(1, '2026-01-29').title).toContain('1 αλλαγή');
  });
  it('the screen registers its changes, with the room button next to them', () => {
    session = startSession(() => H.renderIn(bw.world, 'outs', {}, createElement(OutsScreen as never), {}, {}));
    session.render();
    session.flushEffects();
    expect(pendingNow()).toEqual([]);
    session.render();
    session.press(/Βγάλε όλους όσοι μπορούν/);
    session.render();
    session.flushEffects();
    const p = pendingNow();
    expect(p.map((x) => x.label)).toEqual(['Εξοδούχοι']);
    expect(p[0].bar).toBe(false);
    expect(p[0].words?.stay).toBe('Μένω εδώ');
    // the button is still there while changes wait, so a second room adds to the changes
    expect(session.render()).toMatch(/Βγάλε όλους όσοι μπορούν/);
  });
});

describe('toasts and words', () => {
  it('a toast with «Αναίρεση» stays at least 15 s', () => {
    expect(toastMs({ tone: 'ok', text: 'x', actions: [{ label: 'Αναίρεση', fn: () => {} }] })).toBeGreaterThanOrEqual(
      15000,
    );
  });
  it('no code word of a form in the words', () => {
    for (const f of ['froura', 'frouraSpen', 'hkai', 'outs', 'check'] as const)
      expect(formWord(f)).not.toMatch(/froura/i);
  });
});

describe('Εξοδούχοι: «Αποθήκευση» της ερώτησης με προειδοποιήσεις', () => {
  it('with warnings it opens the confirm dialog and does not save', async () => {
    const save = vi.fn(async () => true);
    const open = vi.fn();
    expect(await leaveSave(2, save, open)()).toBe(false);
    expect(open).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it('with no warnings it saves', async () => {
    const save = vi.fn(async () => true);
    const open = vi.fn();
    expect(await leaveSave(0, save, open)()).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });
});
