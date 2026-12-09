// Office levels 1.2: the org file on disk, invitations and file names.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loadOrg, patchOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { makeInvite, openInvite, inviteName } from '../src/main/features/org/invite';
import { packName } from '../src/main/features/org/names';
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
    expect(opened.org.self.id).toBe(made.invite.to.id);
    expect(opened.org.self.level).toBe('company');
    // the same invitation again: still fine, nothing new
    expect(openInvite(opened.org, JSON.stringify(made.invite))).toEqual({ ok: true, org: opened.org });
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
    expect(packName('1ος Λόχος', 'Μον:άδα?', '2026-12-09T14:05')).toBe('1ος Λόχος προς Μον_άδα_ 09-12-2026 1405.gil');
    expect(inviteName('A/B', 'C')).toBe('Πρόσκληση A_B από C.gil');
  });
});

describe('browser mode', () => {
  it('has three fake companies, one late by 3 days', async () => {
    const r = await orgMock.orgRows('2026-12-09');
    expect(r.ok && r.rows.map((x) => x.office.name)).toEqual(['1ος Λόχος', '2ος Λόχος', '3ος Λόχος']);
    expect(r.ok && r.rows[2].fresh).toEqual({ ok: false, late: 3 });
  });
});
