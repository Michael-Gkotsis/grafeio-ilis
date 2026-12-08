// biome-ignore-all format: dense test code, like the other cell-map tests
// PR2 (Michael 7/12, P-211, P-215): ο χάρτης της ΗΚΑΙ βλέπει παλιούς μικρούς αριθμούς, την επικεφαλίδα «ΔΥΝΑΜΗ» και την ίδια κατηγορία σε δύο γραμμές.
import { describe, it, expect } from 'vitest';
import { fakeState } from './fixtures';
import { headGuesser, hkCover } from '../src/core/excel-in/cellMapHk';
import { coverKeys, hkWhyNot, HK_DRAFT0 } from '../src/core/excel-in/cellMapHkDraft';
import { hkDouble } from '../src/core/excel-in/cellMapHkDouble';
import { hkRowList } from '../src/core/people/hkRows';
import { oldAccept, oldCells, oldIndex, oldWarning, OLD_WHY } from '../src/core/excel-in/cellMapOld';
import type { MapSlot } from '../src/core/excel-in/cellMap';

const s0 = fakeState(10);
const rows = hkRowList(s0.settings.lists);
const count = (ref: string, keys: string[], col: object = { t: 'force' }): MapSlot => ({ ref, t: 'count', row: { keys }, col } as MapSlot);

describe('P-215: η ίδια κατηγορία σε δύο γραμμές', () => {
  it('hkDouble βρίσκει μία κατηγορία που μετριέται σε δύο γραμμές της ίδιας στήλης', () => {
    const [a, b] = rows;
    const found = hkDouble([count('B7', [a, b]), count('B8', [b])], s0.settings);
    expect(found).toHaveLength(1); expect(found[0].refs).toEqual(['B7', 'B8']); expect(found[0].key).toBe(b);
  });
  it('άλλη στήλη, άλλος κανόνας στήλης ή ξεχωριστοί περιορισμοί δεν είναι διπλό', () => {
    const [a, b] = rows;
    expect(hkDouble([count('B7', [a, b]), count('C8', [b])], s0.settings)).toEqual([]);
    expect(hkDouble([count('B7', [b]), count('B8', [b], { t: 'placed' })], s0.settings)).toEqual([]);
    const cadre = { ref: 'B7', t: 'count', row: { keys: [b], who: 'cadre' }, col: { t: 'force' } } as MapSlot;
    const soldier = { ref: 'B8', t: 'count', row: { keys: [b], who: 'soldier' }, col: { t: 'force' } } as MapSlot;
    expect(hkDouble([cadre, soldier], s0.settings)).toEqual([]);
  });
  it('hkWhyNot κλείνει την αποθήκευση με την πρόταση και το label της γραμμής', () => {
    const [a, b] = rows;
    const all = rows.map((key, i) => count('B' + (i + 2), [key]));
    const own = [...all, count('B30', [b])];
    const d = { ...HK_DRAFT0, own, skip: coverKeys(hkCover(s0.settings, own, [])) };
    const why = hkWhyNot(d, { texts: {}, fx: [] }, s0.settings);
    expect(why).toMatch(/^Η ίδια κατηγορία μετριέται σε δύο γραμμές: .+ \(B\d+, B30\)\. Βγάλε τη μία\.$/);
    expect(a).toBeTruthy();
  });
});

describe('P-211: η επικεφαλίδα «ΔΥΝΑΜΗ» είναι η στήλη της δύναμης', () => {
  const guess = headGuesser(s0.settings);
  it('μόνη της → σύνολο δύναμης· με άλλη λέξη όπως πριν', () => {
    expect(guess('ΔΥΝΑΜΗ')).toEqual({ t: 'col', col: { t: 'force' } });
    expect(guess(' Δύναμη ')).toEqual({ t: 'col', col: { t: 'force' } });
    expect(guess('ΔΥΝΑΜΗ ΣΤΕΛΕΧΩΝ')).toBeNull();
  });
});

describe('P-211: αριθμοί του πίνακα που ο χάρτης δεν γράφει', () => {
  const index = oldIndex(s0);
  const texts = { B16: '140', M16: '4', B30: '12', Z99: '7', C3: 'ΣΤΡΑΤΙΩΤΕΣ', D16: '1,5' };
  const find = (kind: 'hkai' | 'services') => oldCells([{ name: 'Φ', texts, fx: [], kids: [] }], { main: 'Φ', slots: [count('C16', [rows[0]]), count('B20', [rows[0]])], kind }, index);
  it('ΗΚΑΙ: μικρός αριθμός στη γραμμή ή στη στήλη ενός κελιού μέτρησης είναι παλιός· πρόταση «Άδειο κελί»', () => {
    const found = find('hkai');
    expect(found.map((x) => x.ref + ':' + x.why)).toEqual(['B16:num', 'M16:num', 'B30:num']);
    expect(oldAccept(found).every((slot) => slot.t === 'text' && slot.text === '')).toBe(true);
    expect(OLD_WHY.num).toBeTruthy(); expect(oldWarning(found, 'Φ')).toContain('B16 140');
  });
  it('άλλα έντυπα δεν ρωτούν για μικρούς αριθμούς', () => { expect(find('services')).toEqual([]); });
});
