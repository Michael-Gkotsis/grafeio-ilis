// PR 2.2 «Νέα ΕΣΣΟ…»: οι στρατιώτες που μένουν μένουν με ό,τι έχουν (P-245), οι νέοι παίρνουν ημερομηνία και ΕΣΣΟ (P-250),
// η γραμμή για τον μήνα που ξεκίνησε στην παλιά σειρά (P-264), «ΛΑΪΟΣ» (P-249). Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { freshState } from '../src/core/esso/esso';
import { stayData } from '../src/core/esso/stayers';
import { leavePlan, leaveText, markArrivals } from '../src/core/esso/stayPlan';
import { seriesNote } from '../src/core/esso/seriesNote';
import { movesOn } from '../src/core/hkai/hkaiText';
import { apply } from '../src/shared/commands';
import { parseRoster } from '../src/shared/roster';
import { stayRooms, stayArgs, roomTick, toggleMan, toggleRoom } from '../src/renderer/pages/settings/model/essoStay';
import { fakeState } from './fixtures';

const TODAY = '2026-10-17';
const E = { s: 'Δ' as const, y: 2026 };

function oldState() {
  const s = fakeState(6);
  s.people = s.people.map((p, i) => ({ ...p, room: i < 3 ? 7 : 8, weapon: i === 0 ? 'W1' : '' }));
  s.statuses = [
    { id: 'a', pid: 1, type: 'EY', from: TODAY, to: TODAY },
    { id: 'b', pid: 5, type: 'EY', from: TODAY, to: TODAY },
  ];
  s.guards = { '2026-10-01': { mg1: 1, mg2: 5 }, [TODAY]: { mg1: 2, mg2: 4, c1: -3 }, '2026-10-18': { mg1: 4 } };
  s.caps = { 1: { sk: 'ΟΧΙ', none: 'x' }, 5: { sk: 'ΟΧΙ' } };
  s.baseline = { 1: { th: 2 }, 5: { th: 1 } };
  s.notes = [
    { id: 'n1', text: 'γενική', at: TODAY },
    { id: 'n2', text: 'για 1 και 5', at: TODAY, pids: [1, 5] },
    { id: 'n3', text: 'για 5', at: TODAY, pids: [5] },
  ];
  s.requests = [{ id: 'r', pid: 5, date: TODAY, text: 'x' }];
  s.dutyOnce = { [TODAY]: ['1', '5', 'c:q'] };
  s.outStay = { [TODAY]: [1, 5] };
  s.assets = [
    { id: 'w1', holder: { k: 'person', pid: 1 } },
    { id: 'w2', holder: { k: 'person', pid: 5 } },
  ] as never;
  s.settings = {
    ...s.settings,
    sources: {
      people: { file: 'C:\\x\\ΔΥΝ.xlsx', sheet: 'S', header: 1, cols: {} },
      cadres: { file: 'C:\\x\\ΣΤΕΛΕΧΗ.xlsx', sheet: 'S', header: 1, cols: {} },
    },
  } as never;
  return s;
}

describe('freshState με στρατιώτες που μένουν', () => {
  it('μένουν η εγγραφή, οι καταστάσεις, οι θέσεις όλου του μήνα, οι ρυθμίσεις υπηρεσιών, το όπλο και οι σημειώσεις τους', () => {
    const n = freshState(oldState(), E, TODAY, 'C:\\Νέος', undefined, new Set([1, 2]));
    expect(n.people.map((p) => p.id)).toEqual([1, 2]);
    expect(n.people[0].weapon).toBe('W1');
    expect(n.statuses.map((x) => x.id)).toEqual(['a']);
    expect(n.guards).toEqual({ '2026-10-01': { mg1: 1 }, [TODAY]: { mg1: 2, c1: -3 } });
    expect(n.caps).toEqual({ 1: { sk: 'ΟΧΙ', none: 'x' } });
    expect(n.baseline).toEqual({ 1: { th: 2 } });
    expect(n.notes.map((x) => [x.id, x.pids])).toEqual([
      ['n1', undefined],
      ['n2', [1]],
    ]);
    expect(n.requests).toEqual([]);
    expect(n.dutyOnce).toEqual({ [TODAY]: ['1', 'c:q'] });
    expect(n.outStay).toEqual({ [TODAY]: [1] });
    expect(n.assets?.map((a) => a.holder)).toEqual([{ k: 'person', pid: 1 }, undefined]);
  });
  it('χωρίς όσους μένουν: όλοι φεύγουν όπως πριν· το Excel των στελεχών μένει συνδεδεμένο, του Δυναμολογίου όχι', () => {
    const n = freshState(oldState(), E, TODAY, 'C:\\Νέος');
    expect(n.people).toEqual([]);
    expect(n.guards).toEqual({ [TODAY]: { c1: -3 } });
    expect(n.notes.map((x) => x.id)).toEqual(['n1']);
    expect(Object.keys(n.settings.sources || {})).toEqual(['cadres']);
  });
  it('άγνωστος αριθμός δεν κάνει τίποτα', () => {
    expect(stayData(oldState(), new Set([99])).people).toEqual([]);
  });
});

describe('το παράθυρο λέει τι φεύγει', () => {
  it('«Φεύγουν 4 στρατιώτες. Αδειάζουν 2 θέσεις από σήμερα (1 σήμερα).»', () => {
    const p = leavePlan(oldState(), new Set([1, 2]), TODAY);
    expect(p).toEqual({ going: 4, seats: 2, seatsToday: 1 });
    expect(leaveText(p)).toBe('Φεύγουν 4 στρατιώτες. Αδειάζουν 2 θέσεις από σήμερα (1 σήμερα).');
    expect(leaveText({ going: 1, seats: 0, seatsToday: 0 })).toBe(
      'Φεύγει 1 στρατιώτης. Δεν αδειάζει καμία θέση από σήμερα.',
    );
  });
});

describe('οι νέοι της πρώτης μέρας', () => {
  it('παίρνουν ημερομηνία άφιξης και ΕΣΣΟ· όσοι έμειναν όχι· η ΗΚΑΛ της μέρας γράφει τους νέους στις ΕΓΓΡΑΦΕΣ', () => {
    const n = freshState(oldState(), E, TODAY, 'C:\\Νέος', undefined, new Set([1, 2]));
    const rows = fakeState(8)
      .people.slice(2)
      .map(({ id, active, ...p }) => ({ ...p, asm: 'Ν' + id, essos: '' }));
    const r = apply(
      n,
      { t: 'importPeople', rows: rows as never, source: 't', deactivateMissing: false },
      { today: TODAY, newId: () => 'x' },
    );
    const s = markArrivals(r.state, new Set([1, 2]), E, TODAY);
    const arrived = s.people.filter((p) => p.inOn === TODAY);
    expect(arrived.length).toBe(rows.length);
    expect(arrived.every((p) => p.essos === '2026 Δ΄')).toBe(true);
    expect(s.people.filter((p) => p.id <= 2).every((p) => !p.inOn)).toBe(true);
    expect(
      movesOn(s, 'inOn', TODAY)
        .map((p) => p.id)
        .sort(),
    ).toEqual(arrived.map((p) => p.id).sort());
  });
  it('χωρίς όσους μένουν: και πάλι ημερομηνία άφιξης για όλους τους νέους· ΕΣΣΟ του αρχείου δεν αλλάζει', () => {
    const n = freshState(oldState(), E, TODAY, 'C:\\Νέος');
    const rows = fakeState(3).people.map(({ id, active, ...p }) => ({ ...p, asm: 'Ν' + id }));
    const r = apply(
      n,
      { t: 'importPeople', rows: rows as never, source: 't', deactivateMissing: true },
      { today: TODAY, newId: () => 'x' },
    );
    const s = markArrivals(r.state, new Set(), E, TODAY);
    expect(s.people.every((p) => p.inOn === TODAY)).toBe(true);
    expect(s.people.some((p) => p.essos === '2026 Γ΄')).toBe(true);
  });
});

describe('μήνας που ξεκίνησε στην παλιά σειρά', () => {
  it('λέει ποιες μέρες είναι στην παλιά σειρά', () => {
    const st = { essos: { s: 'Α' as const, y: 2027, from: '2027-01-26' } };
    expect(seriesNote(st, '2027-01')).toBe('Η σειρά άλλαξε 26/01. Οι μέρες 1–25 όσων έφυγαν είναι στην παλιά σειρά.');
    expect(seriesNote(st, '2027-02')).toBe('');
    expect(seriesNote({ essos: { ...st.essos, from: '2027-01-01' } }, '2027-01')).toBe('');
    expect(seriesNote({ essos: { ...st.essos, from: '2027-01-02' } }, '2027-01')).toContain('Οι μέρες 1 ');
    expect(seriesNote({}, '2027-01')).toBe('');
  });
});

describe('το βήμα «Ποιοι μένουν;»', () => {
  const people = oldState().people;
  it('θάλαμοι με αριθμούς, αναζήτηση, τσεκ ολόκληρου θαλάμου', () => {
    const rooms = stayRooms(people, '');
    expect(rooms.map((r) => [r.label, r.ids.length])).toEqual([
      ['Θ7', 3],
      ['Θ8', 3],
    ]);
    expect(stayRooms(people, people[4].last).map((r) => r.label)).toEqual(['Θ8']);
    let stay: ReadonlySet<number> = new Set();
    expect(stayArgs(stay)).toEqual({});
    stay = toggleRoom(stay, rooms[0]);
    expect(roomTick(rooms[0], stay)).toBe('all');
    stay = toggleMan(stay, rooms[0].ids[0]);
    expect(roomTick(rooms[0], stay)).toBe('some');
    expect(stayArgs(stay)).toEqual({ stay: [...stay].sort((a, b) => a - b) });
    expect(roomTick(rooms[1], stay)).toBe('none');
  });
});

describe('«ΛΑΪΟΣ» μένει ΛΑΪΟΣ στην εισαγωγή', () => {
  it('διαβάζει το Ϊ και ταιριάζει με τον ήδη υπάρχοντα «ΛΑΙΟΣ» με το ΑΣΜ και με το όνομα', () => {
    const HEAD = [
      'Α/Α',
      'Βαθμός',
      'Ο/Σ',
      'Επώνυμο',
      'Όνομα',
      'Πατρώνυμο',
      'ΑΣΜ',
      'Κινητό Τηλέφωνο',
      'ΘΑΛΑΜΟΣ',
      'Σ.Ι',
      'ΠΑΡΑΤΗΡΗΣΕΙΣ',
    ];
    const row = [1, 'ΣΤΡ', 'ΠΖ', 'Λαΐος', 'Νίκος', 'Πέτρος', 123456, 6900000001, 3, 'Ι1', null];
    const rows = parseRoster([{ name: 'ΣΥΝΟΛΙΚΟ', rows: [HEAD, row] }]).rows;
    expect(rows[0].last).toBe('ΛΑΪΟΣ');
    const s = fakeState(1);
    s.people = [{ ...s.people[0], last: 'ΛΑΙΟΣ', first: 'ΝΙΚΟΣ', father: 'ΠΕΤΡΟΣ', asm: '' }];
    const r = apply(
      s,
      { t: 'importPeople', rows, source: 't', deactivateMissing: false },
      { today: TODAY, newId: () => 'x' },
    );
    expect(r.state.people).toHaveLength(1);
  });
});
