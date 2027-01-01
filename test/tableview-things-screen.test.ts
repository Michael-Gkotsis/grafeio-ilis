// @vitest-environment jsdom
// «Ρύθμιση του πίνακα» › «Κάτι άλλο»: a press on each chip gives its table, with its words.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { thingCount, THINGS, type ThingKey } from '../src/core/tableview';
import { PAGE_ROWS } from '../src/renderer/pages/tableview/model/longTable';
import { offeredThings } from '../src/renderer/pages/tableview/model/things';
import { $, $$, byText, heads, open, pick, press, setUp, show, tearDown, text, tick } from './support/tableview-screen';
import { thingsWorld } from './support/tableview-things-world';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const tool = (id: string) => text(`.tv__tool[data-tool="${id}"]`);
/** The buttons of «Ποιους» say the things in the plural. */
const MANY: Record<ThingKey, string> = {
  cadre: 'Στελέχη',
  weapon: 'Όπλα',
  vehicle: 'Οχήματα',
  material: 'Υλικό',
  aev: 'Συντηρήσεις και καύσιμα',
  status: 'Καταστάσεις',
  seat: 'Υπηρεσίες',
  place: 'Θέσεις όπλων',
  wmove: 'Κινήσεις όπλων',
  out: 'Έξοδοι',
  req: 'Αιτήσεις',
  smove: 'Κινήσεις δύναμης',
  end: 'Λήξεις',
  note: 'Σημειώσεις',
  cabs: 'Απουσίες στελεχών',
  cduty: 'Υπηρεσίες στελεχών',
  cmeas: 'Μέτρα στελεχών',
  room: 'Θάλαμοι',
  bed: 'Κρεβάτια',
  locker: 'Φοριαμοί',
};
const chip = (of: ThingKey) => $(`.tv__pick[data-pick="${of}"]`) ?? byText('.tv__pick', MANY[of]);
const headText = () => text('.tv__t thead');
const dock = () => text('.tv__dock-n');
const rows = () => $$('.tv__t tbody tr[data-key]').length;

describe('the chips of the other things', () => {
  it('are only those the unit has and shows', () => {
    const s = thingsWorld();
    expect(offeredThings(s)).toEqual([
      'cadre',
      'status',
      'seat',
      'weapon',
      'place',
      'wmove',
      'out',
      'vehicle',
      'material',
      'aev',
      'req',
      'smove',
      'end',
      'note',
      'cabs',
      'cduty',
      'cmeas',
      'room',
      'bed',
      'locker',
    ]);
    // a soldier's weapon number alone makes a weapon of the register
    const bare = {
      ...s,
      people: s.people.map((p) => ({ ...p, weapon: undefined })),
      assets: [],
      cadreList: [],
      weaponLog: [],
      weaponPlans: [],
      roomPlans: [],
      assetLog: [],
      requests: [],
      notes: [],
      cadreAbs: [],
      cadreNoDuty: [],
      cadreDuties: [],
      cadreDutyOf: {},
    };
    // the secondments and moves of the soldiers stay, and «Λήξεις» is always offered
    expect(offeredThings(bare)).toEqual(['status', 'seat', 'out', 'smove', 'end']);
    expect(offeredThings(bare, 'cadre')).toContain('cadre');
    const hidden = { ...s, settings: { ...s.settings, hide: ['vehicles', 'cadre'] } };
    expect(offeredThings(hidden)).not.toContain('vehicle');
  });

  it('give a table with the words of the thing', async () => {
    await show(undefined, thingsWorld());
    await open('rows');
    for (const of of Object.keys(THINGS) as ThingKey[]) {
      await press(chip(of));
      expect(headText()).toContain(THINGS[of].head);
      expect(tool('rows')).toContain(THINGS[of].head);
      expect(heads().length).toBeGreaterThan(1);
      expect(rows()).toBeGreaterThan(0);
      // a long table draws its first rows only; the count is of all of them
      const all = Number(dock().split(' ')[0]);
      expect(dock()).toContain(thingCount(of, all));
      expect(rows()).toBe(Math.min(all, PAGE_ROWS));
    }
  }, 60_000);

  it('group lines, «Μόνο οι ομάδες», a filter and a column', async () => {
    await show(undefined, thingsWorld());
    await open('rows');
    await press(chip('cadre'));
    const flat = rows();
    await pick('Κάτω από γραμμές ομάδας', 'Βαθμός');
    expect(text('.tv__r--group .tv__count')).toMatch(/στέλεχ|στελέχ/);
    await press(byText('label.tv__tick', 'Μόνο οι ομάδες')!.querySelector('input'));
    expect(rows()).toBeLessThan(flat);
    expect(dock()).toContain(thingCount('cadre', flat));
    expect(tool('rows')).toContain('Ομάδες: Βαθμός (στελέχη)');
    await open('cols');
    await press(byText('.tv__csec-btn', 'Απουσίες'));
    await press(tick('Μέρες απουσίας'));
    expect(heads()).toContain('Μέρες απουσίας');
    await open('filters');
    expect(text('.tv__panel')).toContain('Μένουν γραμμές όπου');
    await press(byText('.tv__panel .tv__link', '+ Όρος'));
    await pick('Στήλη του όρου', 'Βαθμός');
    await press($('.tv__values-btn'));
    await press($$('.tv__values-list input')[0]);
    expect(text('.tv__count-f')).toContain('στελέχη');
  }, 60_000);
});
