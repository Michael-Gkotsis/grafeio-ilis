// @vitest-environment jsdom
// «Ζητά από τα δικά μου πεδία» on the screens: the form and its command, the shared editor, the badge, and the question
// before a field that a service asks for is hidden. Only fake names.
// biome-ignore-all format: dense test code, one line per check
import React, { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Command } from '../src/shared/commands';
import { blocksOf } from '../src/shared/domain';
import type { AppState } from '../src/core/model/state';
import type { BlockNeed } from '../src/core/model/duty';
import type { OwnField } from '../src/core/model/ownField';
import { NeedEditor, needWhy } from '../src/renderer/entities/own-field';
import { OwnFieldsDialog } from '../src/renderer/features/own-fields';
import { glanceOf } from '../src/renderer/features/duty-blocks/model/glance';
import { copyFrom, reviewText } from '../src/renderer/features/duty-blocks/model/steps';
import { blockCommand, initialForm } from '../src/renderer/features/duty-blocks/model/view';
import { rowBadges } from '../src/renderer/pages/guard/model/setup/blocksView';
import { btn, click, mount, text, unmount } from './support/own-mount';
import { fakeState } from './fixtures';

afterEach(unmount);

const field: OwnField = { id: 'f1', desk: 'main', name: 'Δίπλωμα', kind: 'list', items: ['Γ', 'Δ'], who: 'p', vals: { 'p:1': 'Γ', 'p:2': 'Δ' } };
const NEED: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'any', v: ['Γ'] } }] };
const state = (extra: Partial<AppState> = {}): AppState => ({ ...fakeState(5), ownFields: [field], ...extra });

describe('the form of a duty', () => {
  const s = fakeState(5);
  const old = blocksOf(s.settings)[1];
  it('without a condition the commands and the words have nothing new', () => {
    const f = { ...initialForm(undefined), name: 'Πύλη' };
    expect(f.need).toEqual([]);
    expect('need' in blockCommand(undefined, 'sven', f, false)).toBe(false);
    expect('need' in blockCommand(old, 'sven', initialForm(old), false)).toBe(false);
    expect('need' in glanceOf(f, undefined, [], [])).toBe(false);
  });
  it('a condition goes into the command, the glance and the review; taking it out sends null', () => {
    const f = { ...initialForm(undefined), name: 'Πύλη', need: NEED.list, needLoose: true };
    expect(blockCommand(undefined, 'sven', f, false)).toMatchObject({ need: { ...NEED, loose: true } });
    const g = glanceOf(f, undefined, [], [], undefined, [field]);
    expect(g.need).toBe('Δίπλωμα: Γ · χαλαρά');
    expect(reviewText(f, g, 'ΣΒΕΝ')).toContain('ζητά Δίπλωμα: Γ · χαλαρά');
    const had = { ...old, need: NEED };
    expect(initialForm(had).need).toEqual(NEED.list);
    expect(copyFrom(f, had).need).toEqual(NEED.list);
    expect(blockCommand(had, 'sven', { ...initialForm(had), need: [] }, false)).toMatchObject({ need: null });
  });
  it('the badge of the service row says it', () => {
    const b = { ...old, need: NEED };
    expect(rowBadges(b, true, [field]).map((x) => x.text)).toContain('Δίπλωμα: Γ · αυστηρά');
    expect(rowBadges(old, true, [field]).map((x) => x.text).join()).not.toContain('Δίπλωμα');
  });
  it('why it cannot be saved', () => {
    expect(needWhy([field], [], 'p')).toBe('');
    expect(needWhy([field], NEED.list, 'p')).toBe('');
    expect(needWhy([field], [{ k: 'of:f1', rule: { op: 'any' } }], 'p')).toContain('Συμπλήρωσε');
    expect(needWhy([field], NEED.list, 'c')).toContain('δεν είναι για στελέχη');
  });
});

function Box({ start, who = 'p' as const }: { start: BlockNeed['list']; who?: 'p' | 'c' }) {
  const [v, set] = useState({ list: start, loose: false });
  return React.createElement(NeedEditor, { id: 'x', who, list: v.list, loose: v.loose, onChange: set });
}

describe('the editor', () => {
  it('draws nothing with no field for these people and no condition', async () => {
    await mount(React.createElement(Box, { start: [] }), state({ ownFields: undefined }));
    expect(text()).toBe('');
    unmount();
    await mount(React.createElement(Box, { start: [], who: 'c' }), state());
    expect(text()).toBe('');
  });
  it('a condition has the field, «Βγάλε», «Αυστηρά | Χαλαρά» and how many have it today', async () => {
    await mount(React.createElement(Box, { start: [] }), state());
    expect(text()).toContain('Ζητά από τα δικά μου πεδία');
    expect(text()).not.toContain('Αυστηρά');
    unmount();
    await mount(React.createElement(Box, { start: NEED.list }), state());
    expect(text()).toContain('Τώρα: 1 άτομο το έχει');
    await click(btn('Χαλαρά'));
    expect(text()).toContain('μπαίνει τελευταίος');
    await click(btn('Βγάλε'));
    expect(text()).not.toContain('Χαλαρά');
  });
});

describe('«Απόκρυψη» of a field', () => {
  const withNeedState = () => {
    const s = state();
    return { ...s, settings: { ...s.settings, blocks: s.settings.blocks.map((b, i) => (i === 1 ? { ...b, need: NEED } : b)) } };
  };
  it('asks first when a service asks for it, and names the service', async () => {
    const runs: Command[] = [];
    const s = withNeedState();
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), s, runs);
    await click(btn('Απόκρυψη'));
    expect(runs).toEqual([]);
    expect(text()).toContain('Το ζητούν: ' + s.settings.blocks[1].name);
    await click(btn('Απόκρυψη'));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'saveOwnField', field: { id: 'f1', hidden: true } });
  });
  it('hides at once when no service asks', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), state(), runs);
    await click(btn('Απόκρυψη'));
    expect(runs).toHaveLength(1);
  });
});
