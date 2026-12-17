// Office levels L5.1: the six tiers, `Office.tier` in the files, and every level word from one table.
// The three old levels (company 30, unit 40, brigade 50) keep the SAME words as before; the new tiers get sensible words.
import { describe, expect, it } from 'vitest';
import {
  TIERS,
  aboveWord,
  belowTier,
  cardLine,
  eachWord,
  levelOfTier,
  nextNote,
  readOffice,
  readOrg,
  tierOf,
  tierRow,
  unitSumStale,
  unitSumWord,
  whyText,
  type ChildOffice,
  type OrgFile,
  type UnitSumLine,
} from '../src/core/org';
import { allName, levelNoun, sendButton, toParentTitle, exchangeReadOnly } from '../src/renderer/features/org-send';
import { allBannerText, bannerText, missingText, ownRowLabel, switchLabel } from '../src/renderer/app/scopeModel';
import { inviteHelp, LEVEL_CHOICES } from '../src/renderer/pages/settings/model/levelView';
import { levelOf } from '../src/renderer/pages/settings/model/deskView';
import { LEVELS } from '../src/renderer/features/first-start/model/levels';
import { orgTask } from '../src/renderer/pages/today/model/orgTask';
import { lateNote, officeColumn, seeWord, unitTitle } from '../src/renderer/pages/unit-today/model/view';
import { cancelNote } from '../src/renderer/pages/exchange/model/orders';
import { aboveTitle } from '../src/renderer/pages/today/model/aboveTask';
import { inviteName } from '../src/main/features/org/invite';

const off = (level: 'company' | 'unit' | 'brigade', tier?: number, name = 'Γραφείο') => ({
  id: 'x',
  level,
  name,
  ...(tier !== undefined && { tier }),
});

describe('tier in the files', () => {
  it('readOffice keeps a tier that agrees with the level and drops the rest', () => {
    expect(readOffice({ id: 'a', level: 'company', tier: 20, name: 'n' })).toEqual({
      id: 'a',
      level: 'company',
      name: 'n',
      tier: 20,
    });
    expect(readOffice({ id: 'a', level: 'brigade', tier: 60, name: 'n' })?.tier).toBe(60);
    expect(readOffice({ id: 'a', level: 'unit', tier: 30, name: 'n' })).toEqual({ id: 'a', level: 'unit', name: 'n' });
    expect(readOffice({ id: 'a', level: 'company', tier: 70, name: 'n' })).toEqual({
      id: 'a',
      level: 'company',
      name: 'n',
    });
    expect(readOffice({ id: 'a', level: 'company', tier: '30', name: 'n' })?.tier).toBeUndefined();
    expect(readOffice({ id: 'a', level: 'company', tier: null, name: 'n' })?.tier).toBeUndefined();
    expect(readOffice({ id: 'a', level: 'office', tier: 30, name: 'n' })).toBeNull();
  });

  it('an org.json with tiers reads with the same levels as before (an older reader sees only the level)', () => {
    const o = readOrg(
      {
        self: { id: 's', level: 'brigade', tier: 60, name: 'Μεραρχία' },
        parent: { id: 'p', level: 'unit', tier: 50, name: 'bad' },
        children: [{ id: 'c', level: 'company', tier: 10, name: 'Φυλάκιο 1' }],
      },
      () => 'new',
    );
    expect(o.self.level).toBe('brigade');
    expect(o.self.tier).toBe(60);
    expect(o.parent?.tier).toBeUndefined();
    expect(o.children[0].level).toBe('company');
    expect(o.children[0].tier).toBe(10);
  });

  it('tierOf uses the stored tier or the default of the level', () => {
    expect(tierOf(off('company'))).toBe(30);
    expect(tierOf(off('unit'))).toBe(40);
    expect(tierOf(off('brigade'))).toBe(50);
    expect(tierOf(off('company', 20))).toBe(20);
    expect(tierOf(off('brigade', 60))).toBe(60);
    expect(tierOf(off('unit', 10))).toBe(40);
    expect(levelOfTier(10)).toBe('company');
    expect(levelOfTier(40)).toBe('unit');
    expect(levelOfTier(60)).toBe('brigade');
    expect(levelOfTier(70)).toBeNull();
    expect(belowTier(60)).toBe(50);
    expect(belowTier(10)).toBeNull();
  });

  it('every row has every form', () => {
    expect(TIERS.map((r) => r.tier)).toEqual([10, 20, 30, 40, 50, 60]);
    for (const r of TIERS) {
      const texts = [
        r.title,
        r.noun,
        r.the,
        r.self,
        r.acc,
        r.at,
        r.all,
        r.allAcc,
        r.gen,
        r.thisGen,
        r.paper,
        ...Object.values(r.lower),
      ];
      for (const t of texts) expect(t.trim().length).toBeGreaterThan(0);
      expect(r.paper).toBe(r.paper.toUpperCase());
    }
  });
});

describe('the three old levels keep their words', () => {
  it('the office above', () => {
    expect(aboveWord('company')).toBe('ο Λόχος');
    expect(aboveWord('unit')).toBe('η Μονάδα');
    expect(aboveWord('brigade')).toBe('η Ταξιαρχία');
    expect(aboveWord(off('unit'))).toBe('η Μονάδα');
    expect(whyText('asked', 'brigade')).toBe('η Ταξιαρχία το ζήτησε');
    expect(whyText('asked', off('unit'))).toBe('η Μονάδα το ζήτησε');
    const ch = { kind: 'changes' as const, rows: 4, since: null, kb: 3 };
    expect(nextNote(ch, off('unit'))).toBe('Το επόμενο πακέτο θα έχει μόνο τις 4 αλλαγές (περίπου 3 KB).');
    expect(cardLine({ kind: 'full', why: 'gap' }, off('brigade'))).toBe(
      'Το επόμενο πακέτο θα είναι πλήρες: λείπουν αλλαγές.',
    );
  });

  it('the send words and the scope words', () => {
    expect(toParentTitle(off('unit'))).toBe('Προς τη Μονάδα');
    expect(toParentTitle(off('brigade'))).toBe('Προς την Ταξιαρχία');
    expect(sendButton(off('unit'))).toBe('Στείλε στη Μονάδα…');
    expect(sendButton(off('brigade'))).toBe('Στείλε στην Ταξιαρχία…');
    expect(allName(off('unit'))).toBe('Όλη η Μονάδα');
    expect(allName(off('brigade'))).toBe('Όλη η Ταξιαρχία');
    expect(levelNoun(off('company'))).toBe('Λόχος');
    expect(levelNoun(off('unit'))).toBe('Μονάδα');
    expect(levelNoun(off('brigade'))).toBe('Ταξιαρχία');
    expect(unitTitle(off('unit'))).toBe('Σήμερα · Όλη η Μονάδα');
    expect(unitTitle(off('brigade'))).toBe('Σήμερα · Όλη η Ταξιαρχία');
    expect(allBannerText(3, off('unit'))).toBe(
      'Βλέπεις όλη τη Μονάδα (3 λόχοι). Τα στοιχεία κάθε λόχου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.',
    );
    expect(allBannerText(1, off('unit'))).toContain('(1 λόχος)');
    expect(allBannerText(2, off('brigade'))).toBe(
      'Βλέπεις όλη την Ταξιαρχία (2 μονάδες). Τα στοιχεία κάθε μονάδας είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.',
    );
    const org = (level: 'company' | 'unit' | 'brigade', name = ''): OrgFile => ({
      self: off(level, undefined, name),
      children: [],
      remindDays: 1,
    });
    expect(switchLabel(org('company'), null)).toBe('Ο Λόχος μόνος του');
    expect(switchLabel(org('unit'), null)).toBe('Η Μονάδα μόνη της');
    expect(switchLabel(org('brigade'), null)).toBe('Η Ταξιαρχία μόνη της');
    expect(switchLabel(org('unit'), null, true)).toBe('Όλη η Μονάδα');
    expect(ownRowLabel(org('brigade'))).toBe('Η Ταξιαρχία (εδώ)');
    expect(ownRowLabel(org('unit', '1η Μονάδα'))).toBe('1η Μονάδα (εδώ)');
  });

  it('the card, the desks, the exchange and the settings words', () => {
    expect(levelOf('company')).toBe('αυτού του Λόχου');
    expect(levelOf('unit')).toBe('αυτής της Μονάδας');
    expect(levelOf(off('brigade'))).toBe('αυτής της Ταξιαρχίας');
    expect(inviteHelp('brigade')).toBe('Θα είναι Μονάδα, κάτω από εσένα.');
    expect(inviteHelp('unit')).toBe('Θα είναι Λόχος / Ίλη, κάτω από εσένα.');
    const choices = [
      { level: 'company', title: 'Λόχος / Ίλη', help: 'Όπως σήμερα' },
      { level: 'unit', title: 'Μονάδα', help: 'Έχει λόχους / ίλες από κάτω' },
      { level: 'brigade', title: 'Ταξιαρχία', help: 'Έχει μονάδες από κάτω' },
    ];
    expect(LEVEL_CHOICES).toEqual(choices);
    expect(LEVELS).toEqual(choices);
    const withParent: OrgFile = {
      self: off('company'),
      parent: off('unit', undefined, 'M'),
      children: [],
      remindDays: 1,
    };
    expect(exchangeReadOnly(withParent)).toContain('Τα πακέτα προς τη Μονάδα και');
    expect(cancelNote(off('company'))).toBe('Αν ο λόχος την πήρε ήδη, έχει γίνει εκεί.');
    expect(aboveTitle(1)).toBe('Αύριο 1 άτομο σε υπηρεσίες της Μονάδας');
    expect(aboveTitle(2, off('brigade'))).toBe('Αύριο 2 άτομα σε υπηρεσίες της Ταξιαρχίας');
    expect(inviteName('a', 'b')).toContain('Πρόσκληση');
  });

  it('the job «Στείλε στη Μονάδα» and the paper words', () => {
    const o: OrgFile = { self: off('company'), parent: off('unit'), children: [], remindDays: 1 };
    const [t] = orgTask(o, undefined, '2026-12-10', () => {});
    expect(t.title).toBe('Δεν έχεις στείλει ακόμα στη Μονάδα');
    expect(t.btn).toBe('Στείλε στη Μονάδα…');
    const b = orgTask({ ...o, parent: off('brigade') }, undefined, '2026-12-10', () => {})[0];
    expect(b.title).toBe('Δεν έχεις στείλει ακόμα στην Ταξιαρχία');

    const c = (level: 'company' | 'unit' | 'brigade', tier?: number): ChildOffice => ({
      ...off(level, tier),
      name: '3ος Λόχος',
    });
    expect(unitSumWord([c('company'), c('company')])).toBe('ΛΟΧΟΣ');
    expect(unitSumWord([c('unit')])).toBe('ΜΟΝΑΔΑ');
    expect(unitSumWord([c('unit'), c('company')])).toBe('ΓΡΑΦΕΙΟ');
    expect(unitSumWord([])).toBe('ΓΡΑΦΕΙΟ');
    expect(eachWord([c('company')])).toBe('λόχο');
    expect(eachWord([c('unit')])).toBe('μονάδα');
    expect(eachWord([c('unit'), c('company')])).toBe('γραφείο');
    expect(eachWord([])).toBe('γραφείο');
    const line = (office: ChildOffice): UnitSumLine => ({
      office,
      row: { total: 1, apo: 0, kol: 0, avail: 1, guardsN: 0 },
      last: { at: '2026-12-05T09:00', file: 'a.gil' },
    });
    expect(unitSumStale([line(c('company'))], '2026-12-10')).toEqual(['Για τον 3ο Λόχο τα νούμερα είναι της 05/12.']);
    expect(unitSumStale([line({ ...c('unit'), name: '2η Μονάδα' })], '2026-12-10')).toEqual([
      'Για την 2η Μονάδα τα νούμερα είναι της 05/12.',
    ]);
  });

  it('the late-office sentences and the office column', () => {
    const mk = (level: 'company' | 'unit', name: string) => ({
      office: { id: name, level, name } as ChildOffice,
      row: null,
      last: { at: '2026-12-05T09:00', file: 'a.gil' },
      fresh: { ok: false as const, late: 2 },
    });
    const co = mk('company', '1ος Λόχος');
    const un = mk('unit', '2η Μονάδα');
    expect(lateNote([co])?.title).toBe('Ο 1ος Λόχος δεν έστειλε πακέτο από 05/12. Τα νούμερά του είναι της 05/12.');
    expect(lateNote([un])?.title).toBe('Η 2η Μονάδα δεν έστειλε πακέτο από 05/12. Τα νούμερά της είναι της 05/12.');
    expect(seeWord(co)).toBe('Δες τον');
    expect(seeWord(un)).toBe('Δες την');
    expect(officeColumn([co])).toBe('Λόχος');
    expect(officeColumn([un])).toBe('Μονάδα');
    expect(officeColumn([co, un])).toBe('Μονάδα');
    expect(officeColumn([])).toBe('Μονάδα');
  });
});

describe('the new tiers have sensible words', () => {
  it('a Διμοιρία or Φυλάκιο parent', () => {
    expect(toParentTitle(off('company', 20))).toBe('Προς τη Διμοιρία');
    expect(sendButton(off('company', 20))).toBe('Στείλε στη Διμοιρία…');
    expect(sendButton(off('company', 10))).toBe('Στείλε στο Φυλάκιο…');
    expect(sendButton(off('company', 30))).toBe('Στείλε στον Λόχο…');
    expect(toParentTitle(off('company', 30))).toBe('Προς τον Λόχο');
    expect(sendButton(off('brigade', 60))).toBe('Στείλε στη Μεραρχία…');
    expect(aboveWord(off('company', 10))).toBe('το Φυλάκιο');
    expect(aboveWord(off('company', 20))).toBe('η Διμοιρία');
  });

  it('a Λόχος that has Διμοιρίες, a Μεραρχία that has Ταξιαρχίες', () => {
    expect(allName(off('company', 30))).toBe('Όλος ο Λόχος');
    expect(allName(off('brigade', 60))).toBe('Όλη η Μεραρχία');
    expect(allBannerText(2, off('company', 30))).toBe(
      'Βλέπεις όλο τον Λόχο (2 διμοιρίες). Τα στοιχεία κάθε διμοιρίας είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.',
    );
    expect(allBannerText(2, off('brigade', 60))).toContain('όλη τη Μεραρχία (2 ταξιαρχίες)');
    // L5.7 (test by use): offices two steps down are not «ταξιαρχίες»; with none deeper the line is as before
    expect(allBannerText(7, off('brigade', 60), 6)).toBe(
      'Βλέπεις όλη τη Μεραρχία (1 ταξιαρχία και 6 γραφεία πιο κάτω). Τα στοιχεία κάθε γραφείου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.',
    );
    expect(allBannerText(3, off('unit'), 0)).toBe(allBannerText(3, off('unit')));
    // the banner of one office below a unit or higher: a company keeps «τον 2ο Λόχο», a platoon is «το γραφείο «…»»
    const platoon = { id: 'd1', level: 'company' as const, tier: 20 as const, name: '1η Διμοιρία' };
    expect(bannerText(platoon)).toBe('Βλέπεις το γραφείο «1η Διμοιρία». Ό,τι βλέπεις εδώ δεν αλλάζει.');
    expect(missingText(platoon)).toBe('Δεν έχει έρθει ακόμα πακέτο από το γραφείο «1η Διμοιρία».');
    expect(bannerText({ id: 'k', level: 'company', name: '2ος Λόχος' })).toBe('Βλέπεις τον 2ο Λόχο. Ό,τι βλέπεις εδώ δεν αλλάζει.');
    expect(unitSumWord([off('company', 20)])).toBe('ΔΙΜΟΙΡΙΑ');
    expect(unitSumWord([off('company', 10), off('company', 10)])).toBe('ΦΥΛΑΚΙΟ');
    expect(unitSumWord([off('brigade', 50)])).toBe('ΤΑΞΙΑΡΧΙΑ');
    expect(eachWord([off('company', 20)])).toBe('διμοιρία');
    expect(levelOf(off('brigade', 60))).toBe('αυτής της Μεραρχίας');
    expect(levelOf(off('company', 10))).toBe('αυτού του Φυλακίου');
    expect(tierRow(20).title).toBe('Διμοιρία / Ουλαμός');
  });
});
