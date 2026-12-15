// The form of «Ρυθμίσεις › Οπλισμός και υλικό»: lists to categories and back.
//
// Purpose: a field keeps its id when only its neighbours change (records hold the values by field id); the names of a list
//   are cleaned (spaces, doubles); the accessories keep a quantity only above 1; vehicle numbers exist only for vehicles.
// Does NOT: render the card (test/screens-assets.test.ts).
import { describe, expect, it } from 'vitest';
import { catToForm, cfgToForm, formToCat, newFieldId, uniq } from '../src/renderer/pages/settings/model/assetsForm';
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

describe('uniq', () => {
  it('drops empty names, cuts spaces to one and drops doubles of any case', () => {
    expect(uniq(['G3A3', '', '  g3a3 ', 'Μ4  A1', ' '])).toEqual(['G3A3', 'Μ4 A1']);
  });
});

describe('category form', () => {
  it('round-trips a category and keeps the ids of its fields', () => {
    expect(formToCat(catToForm(CAT))).toEqual(CAT);
  });
  it('gives a new field the first free id, and an old field keeps its id when another is added or removed', () => {
    const f = catToForm(CAT);
    expect(newFieldId(f)).toBe('f2');
    const added = formToCat({
      ...f,
      fields: [f.fields[1], { id: newFieldId(f), name: 'Νέο πεδίο' }, f.fields[0]],
    });
    expect(added.fields).toEqual([
      { id: 'f4', name: 'Σκοπευτικό' },
      { id: 'f2', name: 'Νέο πεδίο' },
      { id: 'f1', name: 'Αριθμός κάνης' },
    ]);
    expect(formToCat({ ...f, fields: [f.fields[1]] }).fields).toEqual([{ id: 'f4', name: 'Σκοπευτικό' }]);
  });
  it('keeps a renamed field under its id and drops a field with an empty name', () => {
    const f = catToForm(CAT);
    const fields = [
      { id: 'f1', name: ' Κάνη  νέα ' },
      { id: 'f4', name: ' ' },
    ];
    expect(formToCat({ ...f, fields }).fields).toEqual([{ id: 'f1', name: 'Κάνη νέα' }]);
  });
  it('writes the accessories with a quantity only above 1, without doubles, and none when the list is empty', () => {
    const f = catToForm(CAT);
    const accs = [
      { name: ' Γεμιστήρας ', qty: '2' },
      { name: 'γεμιστήρας', qty: '' },
      { name: 'Λόγχη', qty: '1' },
    ];
    expect(formToCat({ ...f, accs }).accs).toEqual([{ name: 'Γεμιστήρας', qty: 2 }, { name: 'Λόγχη' }]);
    expect(formToCat(f)).not.toHaveProperty('accs');
    expect(catToForm(formToCat({ ...f, accs })).accs).toEqual([
      { name: 'Γεμιστήρας', qty: '2' },
      { name: 'Λόγχη', qty: '' },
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
