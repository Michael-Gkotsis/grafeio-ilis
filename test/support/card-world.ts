// Made-up people for the tests of the «Ατομική καρτέλα»: a soldier and a cadre member with a lot of everything.
import type { AppState, Person } from '../../src/shared/domain';
import { addDays } from '../../src/core/lib/dates';
import { cardDoc, cardMenu, defaultPick, type CardPick, type CardRange, type CardWho } from '../../src/core/card';
import { fakeState } from '../fixtures';

export const TODAY = '2026-12-23';
export const LONG_LAST = 'ΠΑΠΑΔΗΜΗΤΡΑΚΟΠΟΥΛΟΣ-ΧΑΤΖΗΚΩΝΣΤΑΝΤΙΝΙΔΗΣ';
export const LONG_FIELD = 'ΠΕΔΙΟ ΜΕ ΜΕΓΑΛΟ ΟΝΟΜΑ 25';
export const SECRETS = {
  amka: '01019912345',
  afm: '123456789',
  iban: 'GR1601101250000000012300695',
  blood: 'ΑΒ-',
  religion: 'ΔΟΚΙΜΑΣΤΙΚΟ ΔΟΓΜΑ',
  resid: 'ΟΔΟΣ ΔΟΚΙΜΗΣ 7',
  momPhone: '6911111111',
  dadPhone: '6922222222',
  email: 'soldier@example.test',
  notes: 'ΜΥΣΤΙΚΗ ΣΗΜΕΙΩΣΗ ΚΑΡΤΕΛΑΣ',
};
export const LONG_NOTE =
  'ΠΡΩΤΗ ΓΡΑΜΜΗ ΤΗΣ ΣΗΜΕΙΩΣΗΣ\n\nΔΕΥΤΕΡΗ ΓΡΑΜΜΗ.\n' +
  'Κείμενο δοκιμής με πολλές λέξεις για την καρτέλα. '.repeat(38) +
  'ΤΕΛΟΣ';

/** The state with the soldier `1` full: long names, private data, 150 duties over 14 months, 60 leaves. */
export function richState(): AppState {
  const s = fakeState(12);
  const p: Person = {
    ...s.people[0],
    last: LONG_LAST,
    first: 'ΚΩΝΣΤΑΝΤΙΝΟΣ-ΕΜΜΑΝΟΥΗΛ',
    father: 'ΧΑΡΑΛΑΜΠΟΣ',
    notes: SECRETS.notes,
    post: 'ΚΨΜ',
    role: 'ΘΑΛΑΜΑΡΧΗΣ ΤΟΥ ΔΕΥΤΕΡΟΥ ΘΑΛΑΜΟΥ ΜΕ ΠΟΛΥ ΜΕΓΑΛΗ ΠΕΡΙΓΡΑΦΗ ΚΑΘΗΚΟΝΤΩΝ ΚΑΙ ΑΡΜΟΔΙΟΤΗΤΩΝ',
    weapon: '0000123',
    wtype: 'G3A3',
    dn: true,
    inOn: '2025-10-01',
    came: 'ΚΕΝ ΔΟΚΙΜΗΣ',
    amka: SECRETS.amka,
    afm: SECRETS.afm,
    iban: SECRETS.iban,
    blood: SECRETS.blood,
    religion: SECRETS.religion,
    resid: SECRETS.resid,
    momPhone: SECRETS.momPhone,
    dadPhone: SECRETS.dadPhone,
    email: SECRETS.email,
  };
  s.people[0] = p;
  s.settings.place = 'ΑΥΛΩΝΑΣ';
  s.ownFields = [
    {
      id: 'f1',
      desk: 'main',
      name: LONG_FIELD,
      kind: 'text',
      who: 'pc',
      vals: { 'p:1': 'ΤΙΜΗ ΜΕ ΜΕΓΑΛΟ ΚΕΙΜΕΝΟ '.repeat(4), 'c:c1': 'ΝΑΙ' },
    },
  ];
  const kinds = ['sk', 'th', 'mg', 'ly', 'op'] as const;
  // 14 months: November 2025 to December 2026
  s.dutyLog = Object.fromEntries(
    Array.from({ length: 150 }, (_x, i) => [
      addDays('2025-11-02', Math.floor(i * 2.8)),
      [{ pid: 1, kind: kinds[i % kinds.length] }],
    ]),
  );
  s.statuses = Array.from({ length: 60 }, (_x, i) => ({
    id: 'l' + i,
    pid: 1,
    type: 'LEAVE' as const,
    kind: i % 2 ? 'ΚΑΝΟΝΙΚΗ' : 'ΤΙΜΗΤΙΚΗ',
    from: addDays('2025-11-05', i * 6),
    to: addDays('2025-11-05', i * 6 + (i % 3)),
    note: i % 7 ? '' : 'ΠΑΡΑΤΗΡΗΣΗ ΜΕ ΑΡΚΕΤΟ ΚΕΙΜΕΝΟ ΓΙΑ ΤΗΝ ΑΔΕΙΑ ' + i,
  }));
  s.statuses.push(
    {
      id: 'pun1',
      pid: 1,
      type: 'PUN',
      kind: 'ΦΥΛΑΚΙΣΗ',
      from: '2026-03-02',
      to: '2026-03-06',
      note: LONG_NOTE,
      by: 'ΔΚΤΗΣ',
    },
    { id: 'med1', pid: 1, type: 'EY', from: '2026-04-02', to: '2026-04-04', note: 'ΓΡΙΠΗ ΔΟΚΙΜΗΣ' },
  );
  s.notes = [{ id: 'n1', text: LONG_NOTE, at: '2026-05-05', pids: [1], cids: [] }] as AppState['notes'];
  s.cadreList = [
    {
      id: 'c1',
      rank: 'ΛΧΙΑΣ',
      hk: '',
      last: LONG_LAST,
      first: 'ΔΟΚΙΜΗ',
      am: '55555',
      active: true,
      spec: 'ΠΖ',
      phone: '6933333333',
      role: 'ΟΠΛΟΝΟΜΟΣ',
      amka: SECRETS.amka,
      afm: SECRETS.afm,
      iban: SECRETS.iban,
      religion: SECRETS.religion,
      si: 'Ι1',
      weapon: '999',
      wtype: 'M4',
    },
  ];
  s.cadreAbs = Array.from({ length: 14 }, (_x, i) => ({
    id: 'a' + i,
    cid: 'c1',
    kind: ['ka', 'an', 'nos', 'ey'][i % 4],
    from: addDays('2026-01-05', i * 20),
    to: addDays('2026-01-05', i * 20 + 2),
    note: i % 5 ? '' : 'ΣΗΜΕΙΩΣΗ ' + LONG_LAST,
  }));
  return s;
}

/** The pick with every row ticked, the private ones too. */
export function allPick(s: AppState, who: CardWho, range: CardRange = { k: 'all' }): CardPick {
  const menu = cardMenu(s, who, range, TODAY);
  return {
    range,
    items: menu.sections.flatMap((x) => x.items.map((i) => i.id)),
    private: menu.sections.flatMap((x) => x.private.map((i) => i.id)),
  };
}
export const startPick = (s: AppState, who: CardWho, range: CardRange = { k: 'all' }) =>
  defaultPick(cardMenu(s, who, range, TODAY), range);
export const docOf = (s: AppState, who: CardWho, pick: CardPick) => cardDoc(s, who, pick, TODAY);
