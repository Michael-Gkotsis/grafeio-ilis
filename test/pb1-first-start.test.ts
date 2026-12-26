// biome-ignore-all format: dense test code, one line per check
// PB.1a (Michael 15/12, mockups A1-A9): the wizard «Πρώτο άνοιγμα»: when it opens by itself, the draft, the room list,
// the texts of steps 3 and 7, and the command `firstSetup` (one command = one undo). Fake data only.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import { fakeState } from './fixtures';
import { firstStartDue } from '../src/renderer/shared/model/firstStart';
import { draftOf, stepProblem, withKind, STEPS } from '../src/renderer/features/first-start/model/draft';
import { addRoom, moveRoom, quickFill, removeRoom, roomsOf, setHasRooms } from '../src/renderer/features/first-start/model/rooms';
import { kindBox, checkLines } from '../src/renderer/features/first-start/model/texts';
import { levelChange, setupCommand } from '../src/renderer/features/first-start/model/plan';
import { nextLinks } from '../src/renderer/features/first-start/model/next';
import { LEVELS } from '../src/renderer/features/first-start/model/levels';
import { namesProblem } from '../src/core/model/roomNames';
import type { OrgFile } from '../src/core/org';
import { HEAD_MAX, TODAY, headUseOf, setDefault, toggleUse, type HeadZones } from '../src/core/forms/docHead';
import { headCmd, headMade, syncHead, toggleForm } from '../src/renderer/features/first-start/model/headDraft';
import { headBase, OWN_HEAD_NAME } from '../src/renderer/features/first-start/model/headStart';
import { liveZones } from '../src/renderer/features/first-start/model/headLive';

const ctx: Ctx = { today: '2026-12-15', newId: () => 'z1' };
const org = (over: Partial<OrgFile> = {}): OrgFile => ({ self: { id: 'a', level: 'company', name: '' }, children: [], remindDays: 3, ...over });

describe('PB.1a: πότε ανοίγει μόνος του', () => {
  it('μόνο σε άδειο γραφείο με επίπεδο Λόχος', () => {
    expect(firstStartDue(emptyState(), org())).toBe(true);
  });
  it('ποτέ όταν το γραφείο δουλεύει: στρατιώτες, στελέχη, unitSaved, setupDone', () => {
    expect(firstStartDue(fakeState(3), org())).toBe(false);
    const withCadre = { ...emptyState(), cadreList: [{ id: 'c1' } as never] };
    expect(firstStartDue(withCadre, org())).toBe(false);
    const e = emptyState();
    expect(firstStartDue({ ...e, settings: { ...e.settings, unitSaved: true } }, org())).toBe(false);
    expect(firstStartDue({ ...e, settings: { ...e.settings, setupDone: '2026-12-15' } }, org())).toBe(false);
  });
  it('ποτέ όταν το επίπεδο δεν είναι το αρχικό ή το αρχείο δεν διαβάστηκε', () => {
    expect(firstStartDue(emptyState(), null)).toBe(false);
    expect(firstStartDue(emptyState(), org({ self: { id: 'a', level: 'unit', name: 'Μ' } }))).toBe(false);
    expect(firstStartDue(emptyState(), org({ parent: { id: 'p', level: 'unit', name: 'Μ' } }))).toBe(false);
    expect(firstStartDue(emptyState(), org({ children: [{ id: 'k', level: 'company', name: 'Κ' }] }))).toBe(false);
  });
});

describe('PB.1a: το προσχέδιο και τα βήματα', () => {
  it('8 βήματα με τη σειρά του σχεδίου', () => {
    expect(STEPS.map((s) => s.label)).toEqual(['Δουλειά', 'Λειτουργία', 'Γραφείο', 'Μονάδα', 'Όνομα', 'Επικεφαλίδες', 'Θάλαμοι', 'Έλεγχος']);
  });
  it('ξεκινά από τις τωρινές τιμές', () => {
    const s = { ...emptyState().settings, mode: 'unit' as const, place: 'ΒΑΛΤΟΣ' };
    const d = draftOf(s, 'company');
    expect(d).toMatchObject({ mode: 'unit', kind: 'ili', place: 'ΒΑΛΤΟΣ', level: 'company', heads: 'today', hasRooms: true });
    expect(d.names).toHaveLength(8);
  });
  it('νέο γραφείο: καμία μονάδα διαλεγμένη· με αποθηκευμένη απάντηση μένει διαλεγμένη', () => {
    const fresh = emptyState().settings;
    expect(stepProblem('kind', draftOf(fresh, 'company'), null)).toContain('Διάλεξε');
    for (const saved of [{ unitKind: 'lochos' as const }, { unitSaved: true as const }, { setupDone: '2026-12-15' }])
      expect(stepProblem('kind', draftOf({ ...fresh, ...saved }, 'company'), null)).toBeNull();
  });
  it('μόνο τα επίπεδα που υπάρχουν: Λόχος, Μονάδα, Ταξιαρχία', () => {
    expect(LEVELS.map((x) => x.level)).toEqual(['company', 'unit', 'brigade']);
  });
  it('άλλος τύπος μονάδας αλλάζει τις λέξεις της κεφαλίδας, όπως η κάρτα', () => {
    const d = withKind(draftOf(emptyState().settings, 'company'), 'lochos');
    expect(d.kind).toBe('lochos');
    expect(d.unit[2]).toBe('4ος ΛΟΧΟΣ');
    expect(d.unitName).toBe('4ου ΛΟΧΟΥ');
  });
  it('το «Επόμενο» κλείνει: κενό όνομα, όνομα θαλάμου που ξαναλέγεται, επίπεδο που το αρχείο αρνείται', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(stepProblem('name', { ...d, place: ' ' }, null)).toContain('τόπο');
    expect(stepProblem('name', d, null)).toBeNull();
    expect(stepProblem('rooms', { ...d, names: ['Α', 'α'] }, null)).toContain('Δύο θάλαμοι');
    expect(stepProblem('rooms', { ...d, names: [] }, null)).toContain('τουλάχιστον');
    expect(stepProblem('rooms', { ...d, hasRooms: false, names: [] }, null)).toBeNull();
    const withKids = org({ children: [{ id: 'k', level: 'company', name: 'Κ' }], self: { id: 'a', level: 'unit', name: 'Μ' } });
    expect(stepProblem('office', { ...d, level: 'company' }, withKids)).toBeTruthy();
    expect(stepProblem('office', { ...d, level: 'brigade' }, withKids)).toBeNull();
  });
});

describe('PB.1a: η λίστα των θαλάμων (βήμα 6)', () => {
  it('«Όχι» = n 0 χωρίς ονόματα· «Ναι» σε κενή λίστα ξεκινά με 8', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(roomsOf({ ...d, hasRooms: false })).toEqual({ n: 0, per: 4 });
    const none = setHasRooms({ ...d, hasRooms: false, names: [] }, true);
    expect(none.names).toHaveLength(8);
  });
  it('ονόματα ΜΟΝΟ όταν ένας θάλαμος έχει όνομα, όπως η κάρτα· τα κενά μένουν κενά', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(roomsOf({ ...d, names: ['', '', ''] })).toEqual({ n: 3, per: 4 });
    expect(roomsOf({ ...d, names: ['  Θάλαμος   Ιλών ', '', 'Θ3'] })).toEqual({ n: 3, per: 4, names: ['Θάλαμος Ιλών', '', 'Θ3'] });
  });
  it('γρήγορο γέμισμα κρατά τα ονόματα, ▲▼ τα μετακινούν, σβήσιμο και +', () => {
    expect(quickFill(['Α', 'Β'], 4)).toEqual(['Α', 'Β', '', '']);
    expect(quickFill(['Α', 'Β', 'Γ'], 2)).toEqual(['Α', 'Β']);
    expect(quickFill([], 999)).toHaveLength(40);
    expect(moveRoom(['Α', 'Β', 'Γ'], 0, 1)).toEqual(['Β', 'Α', 'Γ']);
    expect(moveRoom(['Α', 'Β'], 0, -1)).toEqual(['Α', 'Β']);
    expect(removeRoom(['Α', 'Β', 'Γ'], 1)).toEqual(['Α', 'Γ']);
    expect(addRoom(['Α'])).toEqual(['Α', '']);
    expect(namesProblem(['Θ2', ''])).toContain('άλλου θαλάμου');
  });
  it('οι ουλαμοί που είχε ο χρήστης μένουν όταν ο αριθμός των θαλάμων δεν αλλάζει', () => {
    const s = { ...emptyState().settings, rooms: { n: 2, per: 1, platoons: [{ name: 'Α', rooms: [2] }, { name: 'Β', rooms: [1] }] } };
    const d = draftOf(s, 'company');
    expect(roomsOf(d).platoons).toHaveLength(2);
    expect(roomsOf({ ...d, names: ['', '', ''] }).platoons).toBeUndefined();
  });
});

describe('PB.1a: οι λέξεις', () => {
  it('το κουτί του βήματος 3 λέει χαρτί, οθόνες και γραμμές αξιωματικών', () => {
    const lo = kindBox('lochos').map((r) => r.text).join(' | ');
    expect(lo).toContain('ΗΚΑΛ');
    expect(lo).toContain('Όλος ο Λόχος');
    expect(lo).toContain('Ταγματάρχες');
    expect(kindBox('ili').map((r) => r.text).join(' | ')).toContain('Όλη η Ίλη');
  });
  it('το βήμα 8 έχει μία γραμμή ανά απάντηση με το βήμα του «Άλλαξε»', () => {
    const d = { ...draftOf(emptyState().settings, 'company'), mode: 'unit' as const, hasRooms: false, heads: 'own' as const };
    const lines = checkLines(d);
    expect(lines.map((l) => l.step)).toEqual(['job', 'mode', 'office', 'kind', 'name', 'heads', 'rooms']);
    expect(lines[1].text).toBe('Μονάδα (συνεχής ροή)');
    expect(lines[6].text).toBe('Χωρίς θαλάμους');
    expect(lines[5].text).toContain('Δική σου');
  });
  it('το A9: πρώτα η «Δική μου» επικεφαλίδα αν διαλέχτηκε, μετά το Δυναμολόγιο· μόνο μέρη που υπάρχουν', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(nextLinks(d)[0]).toMatchObject({ key: 'roster', first: true, view: 'templates', params: { tab: 'import' } });
    expect(nextLinks({ ...d, heads: 'own' })[0]).toMatchObject({ key: 'heads', params: { tab: 'heads' } });
    expect(nextLinks({ ...d, mode: 'unit' }).some((x) => x.key === 'esso')).toBe(false);
    expect(nextLinks(d).some((x) => x.key === 'esso')).toBe(true);
  });
});

describe('PB.1a: το «Τέλος» = μία εντολή firstSetup', () => {
  const fresh = () => ({ ...emptyState() });
  it('γράφει λειτουργία, τύπο, κείμενα, υπογράφοντες, θαλάμους, unitSaved και setupDone', () => {
    const d = { ...withKind(draftOf(fresh().settings, 'company'), 'lochos'), mode: 'unit' as const, place: ' ΣΤΡΑΤΟΠΕΔΟ ', commander: 'ΛΓΟΣ ΑΛΦΑ Α.', names: ['Α', ''] };
    const cmd = setupCommand(d, '2026-12-15');
    expect(cmd.t).toBe('firstSetup');
    const r = apply(fresh(), cmd, ctx);
    const st = r.state.settings;
    expect(st).toMatchObject({ mode: 'unit', unitKind: 'lochos', place: 'ΣΤΡΑΤΟΠΕΔΟ', unitSaved: true, setupDone: '2026-12-15' });
    expect(st.unit[2]).toBe('4ος ΛΟΧΟΣ');
    expect(st.signers).toEqual({ commander: 'ΛΓΟΣ ΑΛΦΑ Α.', sergeant: '' });
    expect(st.rooms).toEqual({ n: 2, per: 4, names: ['Α', ''] });
    expect(r.text).toContain('Πρώτο άνοιγμα');
    expect(r.state.settings.phase).toBe('spen');
  });
  it('«Όχι» θάλαμοι = rooms.n 0· ίδιος τύπος και λειτουργία = καμία εξτρά αλλαγή· κενός υπογράφων δεν σβήνει τον παλιό', () => {
    const base = fresh();
    base.settings = { ...base.settings, signers: { commander: 'ΠΑΛΙΟΣ', sergeant: '' } };
    const d = { ...draftOf(base.settings, 'company'), hasRooms: false, commander: '' };
    const r = apply(base, setupCommand(d, '2026-12-15'), ctx);
    expect(r.state.settings.rooms).toEqual({ n: 0, per: 4 });
    expect(r.state.settings.signers.commander).toBe('ΠΑΛΙΟΣ');
    expect(r.state.settings.unitKind).toBeUndefined();
    expect(r.state.settings.mode).toBeUndefined();
    expect(r.text).toContain('χωρίς θαλάμους');
  });
  it('δεν αγγίζει στρατιώτες ούτε ρυθμίσεις έξω από τα πεδία του οδηγού', () => {
    const base = fakeState(5);
    const d = draftOf(base.settings, 'company');
    const r = apply(base, setupCommand(d, '2026-12-15'), ctx);
    expect(r.state.people).toEqual(base.people);
    expect(r.state.settings.blocks).toEqual(base.settings.blocks);
    expect(r.files).toEqual([]);
  });
  it('το επίπεδο γράφεται μόνο όταν άλλαξε', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(levelChange(d, org())).toBeNull();
    expect(levelChange({ ...d, level: 'unit' }, org())).toBe('unit');
    expect(levelChange({ ...d, level: 'unit' }, null)).toBeNull();
  });
});

describe('PB.1b: η δική μου επικεφαλίδα στην ίδια εντολή', () => {
  const own = (over: Partial<ReturnType<typeof draftOf>> = {}) => {
    const d = draftOf(emptyState().settings, 'company');
    const z: HeadZones = [[{ k: 'text', t: '528 ΤΠ', al: 'c' }, { k: 'gap' }], [], [{ k: 'date' }]];
    return { ...d, heads: 'own' as const, headZ: z, ...over };
  };
  it('αμετάβλητη «Δική μου» δεν σώζεται· η αλλαγμένη ναι· το «Όπως σήμερα» δεν στέλνει κεφαλίδα', () => {
    const d = draftOf(emptyState().settings, 'company');
    expect(headMade(d)).toBe(false);
    expect(headMade({ ...d, heads: 'own' })).toBe(false);
    expect(headCmd({ ...d, heads: 'own' })).toBeUndefined();
    expect('head' in setupCommand({ ...d, heads: 'own' }, '2026-12-15')).toBe(false);
    expect(headMade(own())).toBe(true);
    expect(headMade({ ...own(), heads: 'today' })).toBe(false);
  });
  it('η εντολή έχει head με όνομα, κουτιά και τα 4 κύρια χαρτιά· το τικ βγαίνει/μπαίνει', () => {
    const cmd = setupCommand(own(), '2026-12-15');
    expect(cmd.head).toMatchObject({ name: OWN_HEAD_NAME, forms: ['hkai', 'froura', 'outs', 'hd'] });
    const none = toggleForm(toggleForm(own(), 'hd'), 'outs');
    expect(headCmd(none)!.forms).toEqual(['hkai', 'froura']);
    expect(toggleForm(none, 'roster').headForms).toContain('roster');
  });
  it('ΜΙΑ εντολή: προσθέτει στο settings.heads και βάζει αστέρι στα τσεκαρισμένα, όπως οι Ρυθμίσεις (tick + ★)', () => {
    const base = emptyState();
    const r = apply(base, setupCommand(own(), '2026-12-15'), ctx);
    const st = r.state.settings;
    expect(st.heads).toHaveLength(1);
    const id = st.heads![0].id;
    expect(st.heads![0]).toMatchObject({ name: OWN_HEAD_NAME, z: own().headZ });
    // the same result as the settings give when the user ticks the paper and presses ★
    const viaSettings = ['hkai', 'froura', 'hd', 'outs'].reduce((acc, f) => {
      const t = { ...acc, headUse: toggleUse(acc, f as never, id) };
      return { ...t, headUse: setDefault(t, f as never, id) };
    }, { heads: st.heads, headUse: base.settings.headUse });
    expect(st.headUse).toEqual(viaSettings.headUse);
    expect(headUseOf(st, 'hkai')).toEqual({ on: [TODAY, id], def: id });
    expect(headUseOf(st, 'roster')).toEqual({ on: [TODAY], def: TODAY });
    expect(r.text).toContain('επικεφαλίδα');
  });
  it('μία εντολή = ένα undo· δεύτερο τρέξιμο προσθέτει άλλη κεφαλίδα με ελεύθερο όνομα· γεμάτη λίστα δεν προσθέτει', () => {
    const base = emptyState();
    const r1 = apply(base, setupCommand(own(), '2026-12-15'), ctx);
    const r2 = apply(r1.state, setupCommand(own(), '2026-12-15'), ctx);
    expect(r2.state.settings.heads!.map((h) => h.name)).toEqual([OWN_HEAD_NAME, OWN_HEAD_NAME + ' (2)']);
    const full = { ...base, settings: { ...base.settings, heads: Array.from({ length: HEAD_MAX }, (_, i) => ({ id: 'h' + String(i).padStart(6, '0'), name: 'Κ' + i, z: [[], [], []] as HeadZones })) } };
    expect(apply(full, setupCommand(own(), '2026-12-15'), ctx).state.settings.heads).toHaveLength(HEAD_MAX);
  });
  it('χωρίς τικ στα χαρτιά η κεφαλίδα σώζεται αλλά δεν μπαίνει πουθενά', () => {
    const r = apply(emptyState(), setupCommand(own({ headForms: [] }), '2026-12-15'), ctx);
    expect(r.state.settings.heads).toHaveLength(1);
    expect(r.state.settings.headUse).toBeUndefined();
  });
  it('η αρχή ακολουθεί τις 3 γραμμές όσο δεν την πείραξε ο χρήστης· μετά όχι· τα χαρτιά χωρίς τικ δείχνουν «Όπως σήμερα»', () => {
    const d = draftOf(emptyState().settings, 'company');
    const moved = syncHead(d, { ...d, unit: ['Α', 'Β', 'Γ'] });
    expect(moved.headZ).toEqual(headBase(moved));
    expect(moved.headZ).not.toEqual(d.headZ);
    const edited = own();
    expect(syncHead(edited, { ...edited, unit: ['Α', 'Β', 'Γ'] }).headZ).toEqual(edited.headZ);
    expect(liveZones(own(), 'hkai')).toEqual(own().headZ);
    expect(liveZones(own({ headForms: [] }), 'hkai')).toEqual(headBase(own()));
    expect(liveZones({ ...own(), heads: 'today' }, 'hkai')).toEqual(headBase(own()));
  });
  it('το βήμα 7 λέει «Δική σου · σε N χαρτιά, τα άλλα «Όπως σήμερα»»· ο σύνδεσμος του A9 φεύγει όταν φτιάχτηκε', () => {
    expect(checkLines(own()).find((l) => l.step === 'heads')!.text).toBe('Δική σου · σε 4 χαρτιά, τα άλλα «Όπως σήμερα»');
    expect(checkLines(own({ headForms: ['hd'] })).find((l) => l.step === 'heads')!.text).toBe('Δική σου · σε 1 χαρτί, τα άλλα «Όπως σήμερα»');
    expect(checkLines(own({ headForms: [] })).find((l) => l.step === 'heads')!.text).toContain('δεν μπαίνει σε κανένα χαρτί');
    expect(nextLinks(own()).some((x) => x.key === 'heads')).toBe(false);
    expect(nextLinks({ ...draftOf(emptyState().settings, 'company'), heads: 'own' })[0].key).toBe('heads');
  });
});
