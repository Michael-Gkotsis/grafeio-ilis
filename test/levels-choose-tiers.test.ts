// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L5.2: any of the six levels can be chosen; a company with Διμοιρίες works as a unit with companies.
// Pins `tierRefusal`, `belowTiers`, `patchOrg` / `makeInvite` with a tier, the six tiles, the invite select, the first-start draft and `needsName`.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { emptyState } from '../src/core/model/state';
import { belowTiers, levelRefusal, readOrg, tierOf, tierRefusal, type OrgFile } from '../src/core/org';
import { patchOrg } from '../src/main/features/org/orgDisk';
import { makeInvite, openInvite } from '../src/main/features/org/invite';
import { draftOf, stepProblem } from '../src/renderer/features/first-start/model/draft';
import { tierChange } from '../src/renderer/features/first-start/model/plan';
import { TIER_LEVELS } from '../src/renderer/features/first-start/model/levels';
import { TIER_CHOICES, inviteTiers, needsName } from '../src/renderer/pages/settings/model/levelView';
import { OfficeLevelCard } from '../src/renderer/pages/settings/ui/sections/OfficeLevelCard';
import { NavCtx, OrgCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';

const g = globalThis as unknown as Record<string, unknown>;
const w = window as unknown as Record<string, unknown>;
g.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const company = (extra: Partial<OrgFile> = {}): OrgFile => ({ self: { id: 'c', level: 'company', name: '2ος Λόχος' }, children: [], remindDays: 1, ...extra });
const platoon = { id: 'p1', level: 'company' as const, tier: 20, name: '1η Διμοιρία' };
const unit = (extra: Partial<OrgFile> = {}): OrgFile => ({ self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [{ id: 'k1', level: 'company', name: '1ος Λόχος' }], remindDays: 1, ...extra });
const ok = <T extends { ok: boolean }>(r: T) => { expect(r.ok).toBe(true); return r as Extract<T, { ok: true }>; };

describe('tierRefusal and belowTiers', () => {
  it('a tier must be above every office below and under the office above', () => {
    expect(tierRefusal(company({ children: [platoon] }), 30)).toBeNull();
    expect(tierRefusal(company({ children: [platoon] }), 20)).toContain('Διμοιρία / Ουλαμός');
    expect(tierRefusal(company({ children: [platoon] }), 10)).not.toBeNull();
    expect(tierRefusal(unit(), 30)).toContain('1 γραφείο');
    expect(tierRefusal(unit(), 40)).toBeNull();
    expect(tierRefusal(unit(), 50)).toBeNull();
    expect(tierRefusal(unit({ children: [] }), 10)).toBeNull();
    const under = company({ parent: { id: 'u', level: 'unit', name: 'Μονάδα' } });
    expect(tierRefusal(under, 30)).toBeNull();
    expect(tierRefusal(under, 40)).toContain('πάνω από εσένα');
    expect(tierRefusal(under, 50)).not.toBeNull();
    expect(tierRefusal(company(), 70)).toBe('Αυτό το επίπεδο δεν υπάρχει.');
  });
  it('children kept in a later `below` list count too, and `levelRefusal` still works for the old levels', () => {
    const later = { ...company(), below: [platoon] } as OrgFile;
    expect(tierRefusal(later, 20)).not.toBeNull();
    expect(levelRefusal(unit(), 'company')).toContain('Λόχος / Ίλη');
    expect(levelRefusal(unit(), 'brigade')).toBeNull();
    expect(levelRefusal(company(), 'company')).toBeNull();
  });
  it('belowTiers lists every tier under the office, the next one down first; a Φυλάκιο has none', () => {
    expect(belowTiers(30)).toEqual([20, 10]);
    expect(belowTiers(40)).toEqual([30, 20, 10]);
    expect(belowTiers(60)).toEqual([50, 40, 30, 20, 10]);
    expect(belowTiers(10)).toEqual([]);
  });
});

describe('patchOrg with a tier', () => {
  it('the tier sets the stored level too; the default tier of a level stores no tier', () => {
    const r = ok(patchOrg(company(), { tier: 60 }));
    expect(r.org.self).toMatchObject({ level: 'brigade', tier: 60 });
    const back = ok(patchOrg(r.org, { tier: 50 }));
    expect(back.org.self.level).toBe('brigade');
    expect('tier' in back.org.self).toBe(false);
    expect(ok(patchOrg(company(), { tier: 20 })).org.self).toMatchObject({ level: 'company', tier: 20 });
    expect(ok(patchOrg(company(), { level: 'unit' })).org.self).toMatchObject({ level: 'unit' });
  });
  it('the file reads the same by the old reader: the level is one of the three old values and the tier stays when it fits', () => {
    const made = ok(patchOrg(company(), { tier: 10 })).org;
    const read = readOrg(JSON.parse(JSON.stringify(made)), () => 'n');
    expect(read.self).toMatchObject({ level: 'company', tier: 10 });
    expect(tierOf(read.self)).toBe(10);
    expect(readOrg({ ...made, self: { ...made.self, tier: 60 } }, () => 'n').self.level).toBe('company');
  });
  it('refuses a tier below a child or above the parent, and a number that is no tier', () => {
    expect(patchOrg(company({ children: [platoon] }), { tier: 20 }).ok).toBe(false);
    expect(patchOrg(company({ parent: { id: 'u', level: 'unit', name: 'Μ' } }), { tier: 50 }).ok).toBe(false);
    expect(patchOrg(company(), { tier: 25 })).toEqual({ ok: false, error: 'Αυτό το επίπεδο δεν υπάρχει.' });
  });
  it('the same tier is no change and is never refused', () => {
    expect(patchOrg(unit(), { tier: 40 }).ok).toBe(true);
  });
});

describe('makeInvite with a tier', () => {
  it('a Διμοιρία under a company: the level is company, the tier is kept', () => {
    const r = ok(makeInvite(company(), 'Α Διμοιρία', 'company', 20));
    expect(r.invite.to).toMatchObject({ level: 'company', tier: 20 });
    expect(r.org.children[0]).toMatchObject({ tier: 20 });
  });
  it('the default tier below a unit stores no tier (the invitation is as before)', () => {
    const r = ok(makeInvite(unit({ children: [] }), '3ος Λόχος', 'company', 30));
    expect('tier' in r.invite.to).toBe(false);
  });
  it('refuses a tier that is not below this office', () => {
    expect(makeInvite(company(), 'Χ', 'company', 30).ok).toBe(false);
    expect(makeInvite(company(), 'Χ', 'unit', 40).ok).toBe(false);
    expect(makeInvite(company({ self: { id: 'c', level: 'company', tier: 10, name: 'Φ' } }), 'Χ', 'company', 10).ok).toBe(false);
    expect(makeInvite(company(), 'Χ', 'company', 99).ok).toBe(false);
  });
});

describe('words and rules of the card', () => {
  it('six tiles with their help', () => {
    expect(TIER_CHOICES.map((c) => c.title)).toEqual(['Φυλάκιο', 'Διμοιρία / Ουλαμός', 'Λόχος / Ίλη', 'Μονάδα', 'Ταξιαρχία', 'Μεραρχία']);
    expect(TIER_CHOICES.map((c) => c.help)).toEqual([
      'Κάτω από διμοιρία ή λόχο / ίλη',
      'Κάτω από λόχο / ίλη',
      'Όπως σήμερα',
      'Έχει λόχους / ίλες από κάτω',
      'Έχει μονάδες από κάτω',
      'Έχει ταξιαρχίες από κάτω',
    ]);
    expect(TIER_LEVELS).toEqual(TIER_CHOICES);
  });
  it('the invite select exists only when 2 or more tiers are possible', () => {
    expect(inviteTiers(company())).toEqual([20, 10]);
    expect(inviteTiers(company({ self: { id: 'c', level: 'company', tier: 20, name: 'Δ' } }))).toEqual([10]);
    expect(inviteTiers(company({ self: { id: 'c', level: 'company', tier: 10, name: 'Φ' } }))).toEqual([]);
  });
  it('needsName: any office that is not a plain company with no parent and no children', () => {
    expect(needsName(company())).toBe(false);
    expect(needsName(company({ children: [platoon] }))).toBe(true);
    expect(needsName(company({ self: { id: 'c', level: 'company', tier: 20, name: '' } }))).toBe(true);
    expect(needsName(company({ parent: { id: 'u', level: 'unit', name: 'Μ' } }))).toBe(true);
  });
});

describe('first start', () => {
  const s = emptyState().settings;
  it('the draft keeps a tier and the step refuses a tier that hides an office below', () => {
    const d = { ...draftOf(s, 'company'), level: 'company' as const, tier: 20 };
    expect(tierOf(d)).toBe(20);
    expect(tierOf(draftOf(s, 'brigade', 60))).toBe(60);
    expect(tierOf(draftOf(s, 'unit', 60))).toBe(40);
    expect(stepProblem('office', { ...d, tier: 20 }, company({ children: [platoon] }))).not.toBeNull();
    expect(stepProblem('office', d, company())).toBeNull();
  });
  it('«Τέλος» writes the tier only when it changed', () => {
    const base = draftOf(s, 'company');
    expect(tierChange(base, company())).toBeNull();
    expect(tierChange({ ...base, tier: 20 }, company())).toBe(20);
    expect(tierChange({ ...base, level: 'brigade', tier: 60 }, company())).toBe(60);
    expect(tierChange({ ...base, level: 'unit' }, company())).toBe(40);
    expect(tierChange({ ...base, tier: 20 }, null)).toBeNull();
  });
});

describe('the card draws six tiles', () => {
  const show = async (org: OrgFile, sets: unknown[] = []) => {
    w.api = { orgSet: async (p: unknown) => { sets.push(p); return { ok: true, org }; }, orgInvite: async () => null, orgOpenInvite: async () => null };
    const nav = { view: 'templates', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} } as never;
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => {
      root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(OfficeLevelCard)))));
    });
  };
  const tiles = () => [...document.body.querySelectorAll('.ol__tile')] as HTMLButtonElement[];
  it('six tiles, the tile of the office is pressed', async () => {
    await show(company({ self: { id: 'c', level: 'company', tier: 20, name: 'Δ' }, parent: { id: 'u', level: 'unit', name: 'Μ' } }));
    expect(tiles().map((t) => t.querySelector('b')!.textContent)).toEqual(['Φυλάκιο', 'Διμοιρία / Ουλαμός', 'Λόχος / Ίλη', 'Μονάδα', 'Ταξιαρχία', 'Μεραρχία']);
    expect(tiles().map((t) => t.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false', 'false', 'false']);
  });
  it('a plain company has the third tile pressed; a press sends the tier', async () => {
    const sets: unknown[] = [];
    await show(company(), sets);
    expect(tiles()[2].getAttribute('aria-pressed')).toBe('true');
    await act(async () => { tiles()[3].click(); });
    expect(sets).toEqual([{ tier: 40 }]);
  });
  it('a tile that would hide an office below shows its reason and sends nothing', async () => {
    const sets: unknown[] = [];
    await show(company({ children: [platoon] }), sets);
    await act(async () => { tiles()[1].click(); });
    expect(sets).toEqual([]);
    expect(document.body.textContent).toContain('1 γραφείο από κάτω');
  });
  it('«Φτιάξε πρόσκληση…» of a company asks «Τι γραφείο θα είναι», and a Φυλάκιο has no invitation', async () => {
    await show(company());
    const invite = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Φτιάξε πρόσκληση…'))!;
    await act(async () => { invite.click(); });
    expect(document.body.textContent).toContain('Τι γραφείο θα είναι');
    expect(document.body.textContent).toContain('Θα είναι Διμοιρία / Ουλαμός, κάτω από εσένα.');
  });
  it('a Διμοιρία below has one tier possible: no select', async () => {
    await show(company({ self: { id: 'c', level: 'company', tier: 20, name: 'Δ' } }));
    const invite = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Φτιάξε πρόσκληση…'))!;
    await act(async () => { invite.click(); });
    expect(document.body.textContent).not.toContain('Τι γραφείο θα είναι');
    expect(document.body.textContent).toContain('Θα είναι Φυλάκιο');
  });
});

describe('L5.2: an opened invitation gives its tier', () => {
  const company = (id: string, name: string): OrgFile => readOrg({ self: { id, level: 'company', name }, children: [] }, () => id);
  it('a fresh office that opens an invitation to a Διμοιρία becomes a Διμοιρία under the company', () => {
    const made = makeInvite(company('c1', '1ος Λόχος'), '1η Διμοιρία', 'company', 20);
    if (!made.ok) throw new Error(made.error);
    const opened = openInvite(company('p1', ''), JSON.stringify(made.invite));
    if (!opened.ok) throw new Error(opened.error);
    expect(opened.org.self).toEqual({ id: 'p1', level: 'company', name: '1η Διμοιρία', tier: 20 });
    expect(opened.org.parent?.id).toBe('c1');
  });
  it('an invitation with no tier (a unit invites a company) keeps the level as before', () => {
    const unit = readOrg({ self: { id: 'u1', level: 'unit', name: 'Μονάδα' }, children: [] }, () => 'u1');
    const made = makeInvite(unit, '1ος Λόχος', 'company');
    if (!made.ok) throw new Error(made.error);
    const opened = openInvite(company('c1', ''), JSON.stringify(made.invite));
    if (!opened.ok) throw new Error(opened.error);
    expect(opened.org.self).toEqual({ id: 'c1', level: 'company', name: '1ος Λόχος' });
  });
});
