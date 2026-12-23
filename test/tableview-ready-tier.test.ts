// The ready view over all offices is named by the level of this office: a Ταξιαρχία does not read «Όλη η Μονάδα».
import { describe, expect, it } from 'vitest';
import { tierRow } from '../src/core/org/tiers';
import { listViews } from '../src/renderer/pages/tableview/model/savedViews';

const names = (all?: string) =>
  listViews({ own: [], copy: [], desk: 'main', deskNames: {}, hasOffices: true, all }).map((v) => v.name);

describe('the name of the view of every office', () => {
  it('uses the words of the level of this office', () => {
    expect(names(tierRow(50).all)).toContain('Όλη η Ταξιαρχία σήμερα');
    expect(names(tierRow(30).all)).toContain('Όλος ο Λόχος σήμερα');
    expect(names(tierRow(50).all)).not.toContain('Όλη η Μονάδα σήμερα');
  });
  it('stays «Όλη η Μονάδα σήμερα» for a unit', () => {
    expect(names(tierRow(40).all)).toContain('Όλη η Μονάδα σήμερα');
    expect(names()).toContain('Όλη η Μονάδα σήμερα');
  });
});
