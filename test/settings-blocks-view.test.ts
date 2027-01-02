// The pure rules of the «Υπηρεσίες» card (pages/settings/model/blocksView.ts).
import { describe, expect, it } from 'vitest';
import {
  WEAPON_TIP,
  activeTip,
  blockRows,
  goneRows,
  hideWhy,
  armedTip,
  codesText,
  currentPhase,
  postsWord,
  shapeText,
  shownPosts,
  stateWord,
} from '../src/renderer/pages/guard/model/setup/blocksView';
import { blocksOf } from '../src/shared/domain';
import { fakeState } from './fixtures';

const settings = () => fakeState(3).settings;
const blocks = () => blocksOf(settings(), 'sven');

describe('Υπηρεσίες view', () => {
  it('shows the picked form, or the first when it is gone', () => {
    expect(currentPhase(settings(), 'spen').id).toBe('spen');
    expect(currentPhase(settings(), 'ghost' as never).id).toBe(currentPhase(settings(), 'sven').id);
  });

  it('counts only the posts that are not hidden', () => {
    const b = { ...blocks()[1], posts: [{ code: 'Α' }, { code: '', hidden: true }, { code: '' }] } as ReturnType<
      typeof blocks
    >[number];
    expect(shownPosts(b)).toHaveLength(2);
    expect(codesText(shownPosts(b))).toBe('Α, ?');
  });

  it('writes «θέση» or «θέσεις»', () => {
    expect(postsWord(1)).toBe('θέση');
    expect(postsWord(0)).toBe('θέσεις');
    expect(postsWord(3)).toBe('θέσεις');
  });

  it('says the shape only for several numbers per post', () => {
    const b = blocks().find((x) => x.posts.length > 0)!;
    expect(shapeText({ ...b, per: 1 } as typeof b)).toBe('');
  });

  it('says the state: inactive, armed or unarmed', () => {
    const b = blocks()[1];
    expect(stateWord({ ...b, hidden: true })).toBe('ανενεργή');
    expect(stateWord({ ...b, hidden: false, armed: true })).toBe('ένοπλη');
    expect(stateWord({ ...b, hidden: false, armed: false })).toBe('άοπλη');
  });

  it('says of Λ/Υ what it says of every service (Michael 2/1/2027: two services like the others)', () => {
    const ly = blocks().find((x) => x.kind === 'ly')!;
    const other = blocks().find((x) => x.kind !== 'ly')!;
    expect(activeTip({ ...ly, hidden: false })).toBe(activeTip({ ...other, hidden: false }));
    expect(activeTip({ ...ly, hidden: true })).toBe(activeTip({ ...other, hidden: true }));
  });

  it('has a tip for an inactive and for an active block', () => {
    const b = blocks().find((x) => x.kind !== 'ly')!;
    expect(activeTip({ ...b, hidden: true })).toMatch(/^Ανενεργή: /);
    expect(activeTip({ ...b, hidden: false })).toMatch(/^Ξετσέκαρε /);
    expect(armedTip()).toMatch(/^Σε ένοπλη θέση δεν μπαίνουν /);
    expect(WEAPON_TIP).toMatch(/^Δικό του: .* Της θέσης: /);
  });

  it('lists deleted services; Λ/Υ and Δ/Υ are rows of the one list (Michael 1/12, 2/1/2027)', () => {
    const [ly, dy] = blocks().filter((x) => x.kind === 'ly');
    const b = blocks().find((x) => x.kind !== 'ly')!;
    const list = [ly, { ...dy, hidden: true, gone: '2026-12-01' }, { ...b, hidden: true, gone: '2026-12-02' }];
    expect(goneRows(list)).toEqual([
      { id: dy.id, name: 'Δ/Υ', day: '2026-12-01' },
      { id: b.id, name: b.name, day: '2026-12-02' },
    ]);
    expect(blockRows(list)).toEqual([ly]);
    expect(
      blockRows(blocks())
        .filter((x) => x.kind === 'ly')
        .map((x) => x.name),
    ).toEqual(['Λ/Υ', 'Δ/Υ']);
  });

  it('«Κρύψε» is grey for the form in force', () => {
    expect(hideWhy(settings(), settings().phase || 'sven')).toMatch(/^Ισχύει τώρα/);
    expect(hideWhy(settings(), 'spen')).toBe('');
  });
});
