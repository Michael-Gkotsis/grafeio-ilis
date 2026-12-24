// The one word for the offices below: the bar, the headings, the titles and the panel use the noun of their level.
import { describe, expect, it } from 'vitest';
import type { OrgFile } from '../src/core/org';
import { rowWords } from '../src/renderer/pages/tableview/model/barWords';
import { ANY_OFFICE, officeWordsOf } from '../src/renderer/pages/tableview/model/officeWords';
import { viewShape } from '../src/renderer/pages/tableview/model/views';
import { rowHead } from '../src/renderer/pages/tableview/model/grid';
import { fakeState } from './fixtures';

const office = (id: string, tier?: number) => ({ id, level: 'company' as const, name: id, ...(tier && { tier }) });
const org = (children: ReturnType<typeof office>[], self: Partial<OrgFile['self']> = {}): OrgFile =>
  ({ v: 1, self: { id: 'u', level: 'unit', name: 'Μ', ...self }, children, remindDays: 7 }) as unknown as OrgFile;

const def = { v: 1 as const, row: { by: 'office' as const }, cols: ['str.total'], period: { k: 'today' as const } };

describe('the word of the offices below', () => {
  it('is that of their level, «γραφείο» when they differ, and that of the tier below with none', () => {
    expect(officeWordsOf(org([office('a'), office('b')]), 'ALL').Many).toBe('Λόχοι');
    expect(officeWordsOf(org([office('a', 20), office('b', 20)]), 'ALL').Many).toBe('Διμοιρίες');
    expect(officeWordsOf(org([office('a'), office('b', 20)]), 'ALL')).toEqual(ANY_OFFICE);
    expect(officeWordsOf(org([]), 'ALL').one).toBe('λόχος');
    expect(officeWordsOf(null, 'ALL')).toEqual(ANY_OFFICE);
  });
  it('is said by the bar and the shape of a view', () => {
    const words = officeWordsOf(org([office('a'), office('b')]), 'ALL');
    const s = fakeState(3);
    expect(rowWords(def, true, s, words)).toBe('Λόχοι');
    expect(rowWords(def, false, s, words)).toBe('Όλο το γραφείο');
    expect(viewShape(def, true, words)).toContain('Λόχοι');
    expect(rowHead(def)).toBe('Γραφείο');
  });
});
