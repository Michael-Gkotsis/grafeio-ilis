// 24/11, Michael: the screen Οπλισμός / Οχήματα broke with «slice»: DateField calls onChange with a fake event
// { target: { value } } (like the date input), not with a string. Ported from main (#376) as a test of the two helpers
// that every DateField of the asset dialogs uses (the source-text scan of main is not needed: onChange is typed here).
import { describe, expect, it } from 'vitest';
import { onDate, onDateRequired } from '../src/renderer/features/asset-edit/model/assetForm';

describe('DateField onChange of the asset dialogs', () => {
  it('onDate reads .target.value, also an empty one (the field of an optional date can be cleared)', () => {
    const got: string[] = [];
    onDate((v) => got.push(v))({ target: { value: '12/10/2026' } });
    onDate((v) => got.push(v))({ target: { value: '' } });
    expect(got).toEqual(['12/10/2026', '']);
  });
  it('onDateRequired reads .target.value and ignores an empty one', () => {
    const got: string[] = [];
    onDateRequired((v) => got.push(v))({ target: { value: '12/10/2026' } });
    onDateRequired((v) => got.push(v))({ target: { value: '' } });
    expect(got).toEqual(['12/10/2026']);
  });
});
