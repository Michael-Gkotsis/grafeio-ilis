// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.1b: the desks of an office on the screens: the words, the card «Επίπεδο γραφείου», «Ανταλλαγή» and «Σήμερα» on a desk that is not the main one,
// the dialogs, and the first start that opens a desk invitation (and never opens on a desk).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { addDesk, type OrgFile } from '../src/core/org';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { emptyState } from '../src/core/model/state';
import { ExchangeScreen } from '../src/renderer/pages/exchange';
import { OfficeLevelCard } from '../src/renderer/pages/settings/ui/sections/OfficeLevelCard';
import {
  DESK_FOLDED, DESK_HELP, areasText, deskRows, deskTitle, desksReadOnly, fileBase, inviteDone, levelOf, levelReadOnly, ownerNote, showsTable, toggleArea,
} from '../src/renderer/pages/settings/model/deskView';
import { orgTask, sendOrgOf } from '../src/renderer/pages/today/model/orgTask';
import { exchangeReadOnly } from '../src/renderer/features/org-send';
import { StepOffice } from '../src/renderer/features/first-start/ui/StepOffice';
import { firstStartDue, openWords, NavCtx, OrgCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const one: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [], remindDays: 1 };
const three = (() => {
  const a = addDesk(one, '2ο Γραφείο', ['duty', 'hkai'], 'd1');
  if (!a.ok) throw new Error(a.error);
  const b = addDesk(a.org, '3ο Γραφείο', ['assets'], 'd2');
  if (!b.ok) throw new Error(b.error);
  return b.org;
})();
const onDesk: OrgFile = { ...three, desk: 'd1', parent: { id: 'p', level: 'brigade', name: 'Ταξιαρχία' } };

async function mount(el: React.ReactElement, org: OrgFile | null, api: Record<string, unknown> = {}, today = '2026-12-16') {
  (window as any).api = api;
  const store: any = { state: emptyState(), today, tomorrow: '2026-12-17', run: async () => emptyState(), boot: {}, audit: [] };
  const nav: any = { view: 'exchange', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el)))));
  });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';

describe('the words of the desks', () => {
  it('has the level word in the title and counts the desks', () => {
    expect(deskTitle(three)).toBe('Γραφεία αυτής της Μονάδας (3)');
    expect(levelOf('company')).toBe('αυτού του Λόχου');
    expect(deskTitle({ ...three, self: { ...three.self, level: 'company' } })).toBe('Γραφεία αυτού του Λόχου (3)');
    expect(deskTitle({ ...three, self: { ...three.self, level: 'brigade' } })).toBe('Γραφεία αυτής της Ταξιαρχίας (3)');
  });
  it('makes a row for each desk: own and main marks, areas joined by « · », «—» for the last package', () => {
    const rows = deskRows(onDesk);
    expect(rows.map((r) => [r.name, r.main, r.self, r.last])).toEqual([['Κύριο γραφείο', true, false, '—'], ['2ο Γραφείο', false, true, '—'], ['3ο Γραφείο', false, false, '—']]);
    expect(rows[1].areas).toBe('ΗΚΑΙ · Υπηρεσίες');
    expect(rows[0].areas).toBe('Προσωπικό · Καταστάσεις · Ασφάλεια · Έντυπα και ρυθμίσεις');
    expect(areasText([])).toBe('—');
  });
  it('folds the block for one desk and shows the table for more, or on a PC that is not the main desk', () => {
    expect(showsTable(one)).toBe(false);
    expect(showsTable(three)).toBe(true);
    expect(showsTable({ ...one, desk: 'x' })).toBe(true);
    expect(DESK_FOLDED).toBe('Ένας υπολογιστής κάνει όλη τη δουλειά.');
    expect(DESK_HELP).toContain('Πρόταση αλλαγής');
  });
  it('names the main desk in the read only lines', () => {
    expect(desksReadOnly(onDesk)).toBe('Τα γραφεία τα αλλάζει το Κύριο γραφείο.');
    expect(levelReadOnly(onDesk)).toBe('Το επίπεδο και το όνομα τα αλλάζει το Κύριο γραφείο.');
    expect(exchangeReadOnly(onDesk)).toBe('Τα πακέτα προς την Ταξιαρχία και από τα γραφεία από κάτω τα στέλνει και τα παίρνει το Κύριο γραφείο.');
  });
  it('moves areas with the ticks and says who owns an area now', () => {
    expect(toggleArea(['hkai'], 'people')).toEqual(['people', 'hkai']);
    expect(toggleArea(['people', 'hkai'], 'people')).toEqual(['hkai']);
    expect(ownerNote(three, 'people')).toBe('τώρα: Κύριο γραφείο');
    expect(ownerNote(three, 'duty')).toBe('τώρα: 2ο Γραφείο');
    expect(ownerNote(three, 'duty', 'd1')).toBe('');
  });
  it('says the file of an invitation by its name only', () => {
    expect(fileBase('E:\\Γραφείο\\Πρόσκληση 3ο.gid')).toBe('Πρόσκληση 3ο.gid');
    expect(inviteDone('/a/b/x.gid')).toBe('Η πρόσκληση γράφτηκε: x.gid');
  });
  it('words of the confirm of an opened invitation, with a red line only when soldiers are here', () => {
    const plan = { office: { id: 'u', level: 'unit' as const, name: 'Μονάδα' }, desk: { id: 'd1', name: '2ο Γραφείο' } };
    expect(openWords({ ...plan, peopleHere: 0 })).toEqual({ head: 'Ο υπολογιστής γίνεται το 2ο Γραφείο του Μονάδα.', body: 'Παίρνει όλα τα στοιχεία από την πρόσκληση. Η εφαρμογή θα ξεκινήσει ξανά.', warn: null });
    expect(openWords({ ...plan, peopleHere: 12 }).warn).toBe('Αυτός ο υπολογιστής έχει ήδη 12 στρατιώτες. Θα κρατηθεί αντίγραφο και μετά θα αντικατασταθούν.');
  });
});

describe('the card «Επίπεδο γραφείου»', () => {
  it('one desk: only the folded line and the buttons are new', async () => {
    await mount(React.createElement(OfficeLevelCard), one);
    expect(text()).toContain('Ένας υπολογιστής κάνει όλη τη δουλειά.');
    expect(btn('Πρόσκληση γραφείου…')).toBeTruthy();
    expect(text()).not.toContain('Ήρθε τελευταίο');
    expect(text()).not.toContain('Τα γραφεία τα αλλάζει');
  });
  it('3 desks on the main desk: table, «Άλλαξε» on every row, invitation', async () => {
    await mount(React.createElement(OfficeLevelCard), three);
    expect(text()).toContain('Γραφεία αυτής της Μονάδας (3)');
    for (const h of ['Γραφείο', 'Αλλάζει', 'Ήρθε τελευταίο', 'Κύριο γραφείο', 'κύριο · αυτός ο υπολογιστής', 'ΗΚΑΙ · Υπηρεσίες']) expect(text()).toContain(h);
    expect([...document.body.querySelectorAll('button')].filter((b) => b.textContent === 'Άλλαξε')).toHaveLength(3);
    expect(btn('Πρόσκληση γραφείου…')).toBeTruthy();
    expect(text()).not.toContain('Ένας υπολογιστής κάνει');
  });
  it('3 desks on a desk that is not the main one: read only', async () => {
    await mount(React.createElement(OfficeLevelCard), onDesk);
    expect(text()).toContain('αυτός ο υπολογιστής');
    expect(text()).toContain('Τα γραφεία τα αλλάζει το Κύριο γραφείο.');
    expect(text()).toContain('Το επίπεδο και το όνομα τα αλλάζει το Κύριο γραφείο.');
    expect(btn('Άλλαξε')).toBeUndefined();
    expect(btn('Πρόσκληση γραφείου…')).toBeUndefined();
    expect(btn('Άνοιξε πρόσκληση')).toBeUndefined();
    expect((document.body.querySelector('.ol__tile') as HTMLButtonElement).disabled).toBe(true);
    expect((document.getElementById('ol-self-name') as HTMLInputElement).readOnly).toBe(true);
  });
  it('the invitation dialog sends the name and the areas ticked, and shows the file name', async () => {
    const calls: unknown[][] = [];
    await mount(React.createElement(OfficeLevelCard), one, { orgDeskInvite: async (...a: unknown[]) => { calls.push(a); return { ok: true, org: three, desk: { id: 'd1', name: '2ο' }, file: 'E:\\x\\Πρόσκληση.gid' }; } });
    await click('Πρόσκληση γραφείου…');
    expect(text()).toContain('Τι αλλάζει αυτό το γραφείο;');
    expect(text()).toContain('τώρα: Κύριο γραφείο');
    expect(text()).toContain('Η πρόσκληση έχει όλα τα στοιχεία του γραφείου. Δώσ’ τη μόνο στον υπολογιστή του νέου γραφείου.');
    expect(btn('Αποθήκευση πρόσκλησης…')!.disabled).toBe(true);
    const name = document.getElementById('dk-name') as HTMLInputElement;
    await act(async () => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(name, '4ο Γραφείο'); name.dispatchEvent(new Event('input', { bubbles: true })); });
    const boxes = [...document.body.querySelectorAll('.dk__area input')] as HTMLInputElement[];
    expect(boxes).toHaveLength(7);
    await act(async () => { boxes[3].click(); });
    await click('Αποθήκευση πρόσκλησης…');
    expect(calls).toEqual([['4ο Γραφείο', ['duty']]]);
    expect(text()).toContain('Η πρόσκληση γράφτηκε: Πρόσκληση.gid');
  });
  it('the dialog of a row: the main desk has no ticks; another desk has the red «Βγάλε…»; a refusal is shown', async () => {
    const ops: unknown[] = [];
    await mount(React.createElement(OfficeLevelCard), three, { orgDeskSet: async (op: unknown) => { ops.push(op); return { ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' }; } });
    await click('Άλλαξε');
    expect(text()).toContain('Έχει ό,τι δεν έχουν τα άλλα γραφεία.');
    expect(btn('Βγάλε αυτό το γραφείο…')).toBeUndefined();
    await click('Άκυρο');
    await act(async () => { ([...document.body.querySelectorAll('button')].filter((b) => b.textContent === 'Άλλαξε')[1] as HTMLButtonElement).click(); });
    expect(document.querySelectorAll('.dk__area input')).toHaveLength(7);
    await click('Βγάλε αυτό το γραφείο…');
    expect(text()).toContain('Τα κομμάτια του γυρίζουν στο κύριο γραφείο. Ο υπολογιστής του δεν θα μπορεί να στέλνει αλλαγές.');
    await click('Βγάλε το γραφείο');
    expect(ops).toEqual([{ op: 'remove', id: 'd1' }]);
    expect(text()).toContain('Υπάρχει ήδη γραφείο με αυτό το όνομα.');
  });
  it('areas move: unticking and ticking sends ONE areas change', async () => {
    const ops: unknown[] = [];
    await mount(React.createElement(OfficeLevelCard), three, { orgDeskSet: async (op: unknown) => { ops.push(op); return { ok: true, org: three }; } });
    await act(async () => { ([...document.body.querySelectorAll('button')].filter((b) => b.textContent === 'Άλλαξε')[1] as HTMLButtonElement).click(); });
    const boxes = [...document.body.querySelectorAll('.dk__area input')] as HTMLInputElement[];
    await act(async () => { boxes[0].click(); });
    await click('Αποθήκευση');
    expect(ops).toEqual([{ op: 'areas', id: 'd1', areas: ['people', 'hkai', 'duty'] }]);
  });
});

describe('a desk that is not the main one in «Σήμερα» and «Ανταλλαγή»', () => {
  it('«Σήμερα» has no card «Προς τη Μονάδα» and no job «Στείλε…»', () => {
    const own = { ...three, parent: { id: 'p', level: 'unit' as const, name: 'Μονάδα' } };
    expect(sendOrgOf(own, false)).toBe(own);
    expect(sendOrgOf({ ...own, desk: 'd1' }, false)).toBeNull();
    expect(sendOrgOf(own, true)).toBeNull();
    expect(orgTask(sendOrgOf({ ...own, desk: 'd1' }, false), undefined, '2026-12-16', () => {})).toEqual([]);
    expect(orgTask(own, undefined, '2026-12-16', () => {}).map((t) => t.key)).toEqual(['orgSend']);
  });
  it('«Ανταλλαγή» shows the desk sentence in place of the send and take parts', async () => {
    const calls: string[] = [];
    const api = { orgNext: async () => { calls.push('next'); return { ok: true, next: null }; }, orgRows: async () => ({ ok: true, rows: [] }), orgDeskState: async () => ({ ok: true, desks: [] }) };
    await mount(React.createElement(ExchangeScreen), onDesk, api);
    expect(text()).toContain('Τα πακέτα προς τα πάνω τα στέλνει μόνο το κύριο γραφείο.');
    expect(btn('Πάρε από USB')).toBeUndefined();
    expect(btn('Φέρε από αρχείο…')).toBeUndefined();
    expect(calls).toEqual([]);
  });
  it('«Ανταλλαγή» on the main desk is as before', async () => {
    await mount(React.createElement(ExchangeScreen), { ...three, parent: onDesk.parent }, { orgNext: async () => ({ ok: true, next: null }), orgRows: async () => ({ ok: true, rows: [] }), orgDeskState: async () => ({ ok: true, desks: [] }) });
    expect(btn('Πάρε από USB')).toBeTruthy();
  });
});

describe('first start and a desk invitation', () => {
  const wiz = { d: { level: 'company' }, set() {}, problem: null, org: one, setOrg() {} } as any;
  const plan = { ok: true as const, office: { id: 'u', level: 'unit' as const, name: 'Μονάδα' }, desk: { id: 'd1', name: '2ο Γραφείο' } };
  it('the step «Γραφείο» has the second button; the plan opens the confirm, then the second call is made', async () => {
    const calls: unknown[] = [];
    await mount(React.createElement(StepOffice, { m: wiz }), one, { orgOpenInvite: async () => null, orgDeskOpen: async (c?: boolean) => { calls.push(c); return c ? { ok: true, done: true } : { ...plan, peopleHere: 0 }; } });
    expect(btn('Άνοιξε πρόσκληση…')).toBeTruthy();
    await click('Άνοιξε πρόσκληση γραφείου (.gid)…');
    expect(text()).toContain('Ο υπολογιστής γίνεται το 2ο Γραφείο του Μονάδα.');
    expect(text()).not.toContain('έχει ήδη');
    await click('Γίνε αυτό το γραφείο');
    expect(calls).toEqual([undefined, true]);
  });
  it('with soldiers here the confirm has the red line; Άκυρο makes no second call', async () => {
    const calls: unknown[] = [];
    await mount(React.createElement(StepOffice, { m: wiz }), one, { orgOpenInvite: async () => null, orgDeskOpen: async (c?: boolean) => { calls.push(c); return { ...plan, peopleHere: 40 }; } });
    await click('Άνοιξε πρόσκληση γραφείου (.gid)…');
    expect(text()).toContain('Αυτός ο υπολογιστής έχει ήδη 40 στρατιώτες.');
    await click('Άκυρο');
    expect(calls).toEqual([undefined]);
    expect(text()).not.toContain('Γίνε αυτό το γραφείο');
  });
  it('an error of main is shown and the confirm stays closed', async () => {
    await mount(React.createElement(StepOffice, { m: wiz }), one, { orgOpenInvite: async () => null, orgDeskOpen: async () => ({ ok: false, error: 'Το αρχείο δεν είναι πρόσκληση γραφείου.' }) });
    await click('Άνοιξε πρόσκληση γραφείου (.gid)…');
    expect(text()).toContain('Το αρχείο δεν είναι πρόσκληση γραφείου.');
    expect(btn('Γίνε αυτό το γραφείο')).toBeUndefined();
  });
  it('the wizard never opens by itself on a desk (an empty database from the invitation too), and still opens on a fresh office', () => {
    const fresh = { people: [], cadreList: [], settings: { ...DEFAULT_SETTINGS } };
    const company: OrgFile = { self: { id: 'c', level: 'company', name: '' }, children: [], remindDays: 1 };
    expect(firstStartDue(fresh, company)).toBe(true);
    expect(firstStartDue(fresh, { ...company, desks: three.desks, desk: 'd1' })).toBe(false);
    expect(firstStartDue(fresh, { ...company, desk: 'd1' })).toBe(false);
    expect(firstStartDue(fresh, { ...company, desks: three.desks })).toBe(false);
  });
});
