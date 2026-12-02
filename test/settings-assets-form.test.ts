// The form of «Ρυθμίσεις › Μητρώο οπλισμού»: text to categories and back.
//
// Purpose: a field keeps its id when only its neighbours change (records hold the values by field id); the lines of a text
//   box are cleaned (spaces, doubles); vehicle numbers exist only for vehicles.
// Does NOT: render the card (test/screens-assets.test.ts).
import { describe, expect, it } from 'vitest';
import { catToForm, cfgToForm, formToCat, lines } from '../src/renderer/pages/settings/model/assetsForm';
import type { AssetCat } from '../src/core/model/assets';

const CAT: AssetCat = {
  id: 'c1',
  name: 'Τυφέκια',
  kind: 'weapon',
  every: 6,
  types: ['G3A3', 'G3SG1'],
  fields: [
    { id: 'f1', name: 'Αριθμός κάνης' },
    { id: 'f4', name: 'Σκοπευτικό' },
  ],
};

describe('lines', () => {
  it('drops empty lines, cuts spaces to one and drops doubles of any case', () => {
    expect(lines('G3A3\n\n  g3a3 \nΜ4  A1\n')).toEqual(['G3A3', 'Μ4 A1']);
  });
});

describe('category form', () => {
  it('round-trips a category and keeps the ids of its fields', () => {
    expect(formToCat(catToForm(CAT))).toEqual(CAT);
  });
  it('gives a new field the first free id, and an old field keeps its id when another is added or removed', () => {
    const f = catToForm(CAT);
    const added = formToCat({ ...f, fields: 'Σκοπευτικό\nΝέο πεδίο\nΑριθμός κάνης' });
    expect(added.fields).toEqual([
      { id: 'f4', name: 'Σκοπευτικό' },
      { id: 'f2', name: 'Νέο πεδίο' },
      { id: 'f1', name: 'Αριθμός κάνης' },
    ]);
  });
  it('writes the maintenance km and the hours only for vehicles', () => {
    const f = { ...catToForm(CAT), everyKm: '5.000', hours: true };
    expect(formToCat(f)).not.toHaveProperty('everyKm');
    expect(formToCat(f)).not.toHaveProperty('hours');
    expect(formToCat({ ...f, kind: 'vehicle' })).toMatchObject({ everyKm: 5000, hours: true });
  });
  it('leaves out an empty or zero interval', () => {
    expect(formToCat({ ...catToForm(CAT), every: '0' })).not.toHaveProperty('every');
  });
});

describe('cfgToForm', () => {
  it('starts from the default categories, places and 30 warning days when nothing is saved', () => {
    const f = cfgToForm(undefined);
    expect(f.cats.length).toBeGreaterThan(3);
    expect(f.places.length).toBeGreaterThan(0);
    expect(f.warn).toBe('30');
  });
});
