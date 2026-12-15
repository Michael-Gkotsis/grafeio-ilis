// PF.1: the soldier card shows the Σ.Ι. once («Ι4 ΠΑΘΟΛΟΓΙΚΟ», not «Ι4 ΠΑΘΟΛΟΓΙΚΟ · ΠΑΘΟΛΟΓΙΚΟ»).
import { describe, expect, it } from 'vitest';
import { siOf } from '../src/core/people/si';
import { siLine } from '../src/renderer/widgets/person-sheet/model/siLine';

describe('PF.1 soldier card Σ.Ι. line', () => {
  it('shows the category once', () => {
    const line = siLine(siOf({ si: 'Ι4', siCat: 'ΠΑΘΟΛΟΓΙΚΟ' }));
    expect(line).toBe('Ι4 ΠΑΘΟΛΟΓΙΚΟ');
    expect(line.split('ΠΑΘΟΛΟΓΙΚΟ')).toHaveLength(2);
  });
  it('shows a dash with no Σ.Ι.', () => {
    expect(siLine(null)).toBe('—');
  });
});
