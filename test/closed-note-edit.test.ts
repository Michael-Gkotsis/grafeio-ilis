// Editing a note while a side is closed («Ρυθμίσεις › Λειτουργίες»): the people the list does not show stay in it.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { startSession, settle, type Session } from './support/probe';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import { EditDialog } from '../src/renderer/features/note-compose';
import { openNotes } from '../src/renderer/shared/lib/openSide';
import { setupHide } from '../src/renderer/shared/lib/functions';
import type { Command } from '../src/shared/commands';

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

describe('editing a note with a closed side', () => {
  it('saves the hidden people again', async () => {
    const cid = bw.world.state.cadreList[0].id;
    const stored = { id: 'n1', text: 'Σημείωση και για τους δύο', at: H.TODAY, pids: [2], cids: [cid] };
    const settings = { ...bw.world.state.settings, hide: setupHide('cadre') };
    const state = { ...bw.world.state, settings, notes: [stored] };
    const shown = openNotes(settings, state.notes)[0];
    expect(shown.pids).toEqual([]);
    const runs: Command[] = [];
    const run = async (c: Command) => {
      runs.push(c);
      return null;
    };
    const world = withState(bw.world, state, { run: run as never });
    session = startSession(() =>
      H.renderIn(world, 'notes', {}, createElement(EditDialog, { note: shown, onClose: () => {} })),
    );
    session.render();
    session.press('Αποθήκευση');
    await settle();
    expect(runs[0]).toMatchObject({ t: 'editNote', id: 'n1', patch: { who: { pids: [2], cids: [cid] } } });
  });
});
