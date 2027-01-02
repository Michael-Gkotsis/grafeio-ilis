// Λ/Υ and Δ/Υ on the screens: two services like the others (Michael 2/1/2027). Made-up data only.
import { createElement, type ComponentType } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { FULL_DAY } from '../src/core/model/shifts';
import { blockCommand, initialForm, isFullDay, type BlockF } from '../src/renderer/features/duty-blocks/model/view';
import { EditBlockDialog } from '../src/renderer/screens/settings';
import { SetupTab } from '../src/renderer/pages/guard/ui/setup/SetupTab';
import { goneRows, blockRows } from '../src/renderer/pages/guard/model/setup/blocksView';
import { dutyColsOf, lyColsOf } from '../src/renderer/pages/guard/model/setup/dutyCols';
import { weightRows } from '../src/renderer/pages/guard/model/weightDraft';
import { shareRows } from '../src/renderer/pages/settings/model/centreView';
import { fakeState } from './fixtures';
import * as H from './support/screens-harness';

const D = '2026-10-12';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'z' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const blk = (s: AppState, id: string) => blocksOf(s.settings, 'sven').find((b) => b.id === id)!;
/** What «Άλλαξε» saves after the user changed `patch` of the form it opened with. */
const save = (s: AppState, id: string, patch: Partial<BlockF> = {}) => {
  const b = blk(s, id);
  const f = { ...initialForm(b, s.settings.lists, D), ...patch };
  const rotating = b.posts.some((p) => p.rot != null);
  return run(s, blockCommand(b, 'sven', f, rotating, undefined, []) as Command);
};

describe('«Άλλαξε» of Λ/Υ and Δ/Υ', () => {
  it('opens and saves with no change: neither block changes', () => {
    const s = fakeState(10);
    for (const id of ['ly1', 'dy1']) expect(blk(save(s, id), id)).toEqual(blk(s, id));
  });
  it('reads the stored whole day as «24ωρη»', () => {
    const s = fakeState(10);
    const f = initialForm(blk(s, 'ly1'), s.settings.lists, D);
    expect(f.mode).toBe('fixed');
    expect(f.hrs).toEqual([FULL_DAY]);
    expect(isFullDay(f)).toBe(true);
  });
  it('saves name, people, hours, weapon, «όσοι έχουν πόστο» and the ΕΣΣΟ share with one command', () => {
    const s0 = fakeState(10);
    const s = save(s0, 'ly1', {
      name: 'Λοχίας Υπηρεσίας',
      per: 2,
      mode: 'fixed',
      hrs: ['08:00-20:00'],
      armed: true,
      withPost: true,
      essoShare: true,
    });
    expect(blk(s, 'ly1')).toMatchObject({ name: 'Λοχίας Υπηρεσίας', armed: true, withPost: true, essoShare: true });
    expect(
      blk(s, 'ly1')
        .posts.filter((p) => !p.hidden)
        .map((p) => p.hrs),
    ).toEqual(['08:00-20:00', '08:00-20:00']);
    expect(blk(s, 'dy1')).toEqual(blk(s0, 'dy1'));
  });
  it('a removed seat stays removed after the service is closed and opened again', () => {
    const two = save(fakeState(10), 'ly1', { per: 2 });
    const one = save(two, 'ly1', { per: 1 });
    const open = save(save(one, 'ly1', { active: false }), 'ly1', { active: true });
    expect(blk(open, 'ly1').posts.map((p) => !!p.hidden)).toEqual([false, true]);
    const gone = run(one, { t: 'delBlock', phase: 'sven', id: 'ly1' });
    const back = run(gone, { t: 'restoreBlock', phase: 'sven', id: 'ly1' });
    expect(blk(back, 'ly1').posts.map((p) => !!p.hidden)).toEqual([false, true]);
  });
  it('closed in the form, the first seat says so too (an older version reads only that)', () => {
    const s = save(fakeState(10), 'dy1', { active: false });
    expect(blk(s, 'dy1').hidden).toBe(true);
    expect(blk(s, 'dy1').posts[0].hidden).toBe(true);
  });
});

describe('the lists of the services', () => {
  it('they are two rows of the one list, and a deleted one is offered back', () => {
    const s = fakeState(10);
    expect(
      blockRows(blocksOf(s.settings))
        .filter((b) => b.kind === 'ly')
        .map((b) => b.id),
    ).toEqual(['ly1', 'dy1']);
    const del = run(s, { t: 'delBlock', phase: 'sven', id: 'dy1' });
    expect(goneRows(blocksOf(del.settings, 'sven'))).toEqual([{ id: 'dy1', name: 'Δ/Υ', day: D }]);
  });
  it('have a column each for Σ.Ι. and Καταστάσεις', () => {
    const st = fakeState(10).settings;
    expect(dutyColsOf(st).some((c) => c.kind === 'ly')).toBe(false);
    expect(lyColsOf(st).map((c) => c.id)).toEqual(['ly1', 'dy1']);
  });
  it('are rows of «Βαριές υπηρεσίες» and of the ΕΣΣΟ share (off at the start)', () => {
    const s = fakeState(10);
    expect(weightRows(s.settings).map((r) => r.id)).toEqual(expect.arrayContaining(['ly1', 'dy1']));
    const share = shareRows(s, D).filter((r) => r.id === 'ly1' || r.id === 'dy1');
    expect(share.map((r) => r.shared)).toEqual([false, false]);
  });
});

describe('the markup', () => {
  let world: H.World;
  beforeAll(async () => {
    H.quietKnownWarnings();
    H.installBrowserStubs();
    H.freezeClock();
    world = await H.makeWorld();
  });
  const dialog = (id: string) =>
    H.renderIn(
      world,
      'guard',
      {},
      createElement(EditBlockDialog, {
        phase: world.state.settings.phase,
        b: blocksOf(world.state.settings).find((b) => b.id === id)!,
        onClose: () => {},
        onDelete: () => {},
        onCopy: () => {},
      }),
    );

  it('«Άλλαξε» of Λ/Υ and Δ/Υ has the parts of every service and the post choice', () => {
    for (const id of ['ly1', 'dy1']) {
      const html = dialog(id);
      for (const part of ['Βασικά', 'Ώρες', 'Πότε ισχύει', 'Ενεργή', 'Διαγραφή της υπηρεσίας…', 'Φτιάξε άλλη μία'])
        expect(html).toContain(part);
      expect(html).toContain('Μπαίνουν αυτόματα και όσοι έχουν πόστο');
    }
    expect(dialog('th')).not.toContain('όσοι έχουν πόστο');
  });
  it('the list «Οι υπηρεσίες της μονάδας» has a row for each of the two', () => {
    const props = { onTab: () => {}, onFixed: () => {} };
    const html = H.renderIn(
      world,
      'guard',
      { gset: 'blocks' },
      createElement(SetupTab as ComponentType<typeof props>, props),
    );
    for (const name of ['Λ/Υ', 'Δ/Υ']) expect(html).toMatch(new RegExp('svc-row__name">\\s*' + name + '\\s*<'));
    expect(html).not.toContain('Λ/Υ και Δ/Υ');
  });
});
