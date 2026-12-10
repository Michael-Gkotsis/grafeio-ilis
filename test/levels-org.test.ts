// Office levels 1.2: the org file on disk, invitations and file names.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loadOrg, patchOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { makeInvite, openInvite, inviteName } from '../src/main/features/org/invite';
import { packName } from '../src/main/features/org/names';
import { readOrg, readPackMeta } from '../src/core/org';
import { orgMock } from '../src/renderer/shared/api/orgMock';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-org-'));

describe('org.json', () => {
  it('missing = company, nothing is written', () => {
    const dir = tmp();
    const org = loadOrg(dir);
    expect(org.self.level).toBe('company');
    expect(org.children).toEqual([]);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
  it('a change is saved and read back', () => {
    const dir = tmp();
    const r = patchOrg(loadOrg(dir), { level: 'unit', name: ' Μονάδα ', remindDays: 3, folder: 'X:\\κοινός' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    saveOrg(dir, r.org);
    const back = loadOrg(dir);
    expect(back.self).toMatchObject({ level: 'unit', name: 'Μονάδα' });
    expect([back.remindDays, back.folder]).toEqual([3, 'X:\\κοινός']);
    expect(patchOrg(back, { remindDays: 99 }).ok).toBe(false);
  });
});

describe('org.json checks at the boundary', () => {
  const withKids = readOrg(
    { self: { id: 'u', level: 'unit', name: 'M' }, children: [{ id: 'c', level: 'company', name: '1ος' }] },
    () => 'x',
  );
  it('refuses «Λόχος / Ίλη» for an office with children, and days outside 1 to 30', () => {
    const r = patchOrg(withKids, { level: 'company' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/1 γραφείο από κάτω/);
    expect(patchOrg(withKids, { level: 'brigade' }).ok).toBe(true);
    expect(patchOrg(withKids, { remindDays: 0 }).ok).toBe(false);
    expect(patchOrg(withKids, { remindDays: 31 }).ok).toBe(false);
    expect(patchOrg({ ...withKids, children: [] }, { level: 'company' }).ok).toBe(true);
  });
  it('keeps a valid `sent` and drops junk', () => {
    const base = { self: { id: 'u', level: 'company', name: 'M' } };
    expect(readOrg({ ...base, sent: { at: '2026-12-09T10:00:00', to: 'p' } }, () => 'x').sent).toEqual({
      at: '2026-12-09T10:00:00',
      to: 'p',
    });
    for (const bad of [{ at: 5, to: 'p' }, { at: 'x' }, 'x', null])
      expect(readOrg({ ...base, sent: bad }, () => 'x').sent).toBeUndefined();
  });
});

describe('invitations', () => {
  const parent = { ...loadOrg(tmp()), self: { id: 'p1', level: 'unit' as const, name: 'Μονάδα' } };
  const made = makeInvite(parent, '1ος Λόχος', 'company');
  it('the higher office adds the child and the lower office opens it once', () => {
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.org.children).toHaveLength(1);
    const child = loadOrg(tmp());
    const opened = openInvite(child, JSON.stringify(made.invite));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.org.parent?.id).toBe('p1');
    expect(opened.org.self.id).toBe(child.self.id);
    expect(opened.org.inviteId).toBe(made.invite.to.id);
    expect(opened.org.self.level).toBe('company');
    // the same invitation again: still fine, nothing new
    expect(openInvite(opened.org, JSON.stringify(made.invite))).toEqual({ ok: true, org: opened.org });
  });
  it('an office with no name takes the name of the invitation; a named office keeps its own', () => {
    if (!made.ok) return;
    const child = loadOrg(tmp());
    const opened = openInvite(child, JSON.stringify(made.invite));
    expect(opened.ok && opened.org.self.name).toBe('1ος Λόχος');
    const named = { ...child, self: { ...child.self, name: 'Δικό μου' } };
    const kept = openInvite(named, JSON.stringify(made.invite));
    expect(kept.ok && kept.org.self.name).toBe('Δικό μου');
  });
  it('an invitation for another office id is refused', () => {
    if (!made.ok) return;
    const other = {
      ...loadOrg(tmp()),
      self: { id: 'other', level: 'company' as const, name: 'Άλλος' },
      parent: made.invite.from,
    };
    expect(openInvite(other, JSON.stringify(made.invite)).ok).toBe(false);
    expect(openInvite(loadOrg(tmp()), '{"x":1}').ok).toBe(false);
    expect(openInvite(loadOrg(tmp()), 'junk').ok).toBe(false);
  });
});

describe('names', () => {
  it('the package name is safe for FAT32', () => {
    expect(packName('1ος Λόχος', 'Μον:άδα?', '2026-12-09T14:05')).toBe('1ος Λόχος προς Μον_άδα_ 09-12-2026 140500.gil');
    expect(inviteName('A/B', 'C')).toBe('Πρόσκληση A_B από C.gil');
  });
});

describe('browser mode', () => {
  it('has three fake companies, one late by 3 days', async () => {
    const r = await orgMock.orgRows('2026-12-09');
    expect(r.ok && r.rows.map((x) => x.office.name)).toEqual([
      '1ος Λόχος',
      'Λόχος Διοίκησης και Υποστήριξης',
      '3ος Λόχος',
    ]);
    expect(r.ok && r.rows[2].fresh).toEqual({ ok: false, late: 3 });
  });
});

describe('office ids never change', () => {
  it('a unit with children opens a brigade invitation: self.id stays', () => {
    const brigade = { ...loadOrg(tmp()), self: { id: 'b1', level: 'brigade' as const, name: 'Ταξιαρχία' } };
    const made = makeInvite(brigade, 'Μονάδα', 'unit');
    if (!made.ok) throw new Error(made.error);
    const unit = {
      ...loadOrg(tmp()),
      self: { id: 'u1', level: 'unit' as const, name: 'Μονάδα' },
      children: [{ id: 'c1', level: 'company' as const, name: '1ος Λόχος' }],
    };
    const r = openInvite(unit, JSON.stringify(made.invite));
    expect(r.ok && r.org.self.id).toBe('u1');
    expect(r.ok && r.org.children).toEqual(unit.children);
    expect(r.ok && r.org.inviteId).toBe(made.invite.to.id);
  });
  it('readOrg and readPackMeta keep the new fields and drop junk', () => {
    const o = (id: string) => ({ id, level: 'unit', name: 'x' });
    expect(readOrg({ self: o('a'), inviteId: 'z' }, () => 'n').inviteId).toBe('z');
    expect(readOrg({ self: o('a'), inviteId: 5 }, () => 'n').inviteId).toBeUndefined();
    const m = { v: 1, from: o('a'), to: o('b'), at: 't', schema: 1, appVersion: 'v' };
    expect(readPackMeta({ ...m, invite: 'z' })?.invite).toBe('z');
    expect(readPackMeta({ ...m, invite: '' })?.invite).toBeUndefined();
    expect(readPackMeta({ ...m, invite: 7 })?.invite).toBeUndefined();
  });
});
