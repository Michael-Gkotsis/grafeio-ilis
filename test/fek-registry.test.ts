// biome-ignore-all format: dense test code, one line per check
// The registry of the ΦΕΚ rules (proposal 17): ids, sources, places, and numbers that equal the defaults of the app.
import { describe, expect, it } from 'vitest';
import { FEK_RULES, fekRule, fekTip, leaveRuleId, NO_FEK } from '../src/core/fek/rules';
import { FEK_CHECKED, FEK_SOURCES } from '../src/core/fek/sources';
import { commonPerMonth, defaultRule, HON_KEY, kindKey, SHORT_KEY, SICK_KEY, TAP_KEY } from '../src/core/leaves/rules';
import { JAIL_FREE, newServe } from '../src/core/leaves/service';
import { sideOfRow } from '../src/core/people/rankSide';
import { SCREEN_IDS } from '../src/renderer/app/screenId';
import { SET_SECTIONS } from '../src/renderer/pages/settings/model/screenView';
import { guideView, visibleLines } from '../src/renderer/guideShown';
import { GUIDE } from '../src/renderer/guideText';
import { setupHide } from '../src/renderer/shared/lib/functions';

describe('the ΦΕΚ registry', () => {
  it('ids are unique and every source exists', () => {
    expect(new Set(FEK_RULES.map((r) => r.id)).size).toBe(FEK_RULES.length);
    expect(new Set(FEK_RULES.map((r) => r.topic)).size).toBe(FEK_RULES.length);
    const ids = new Set(FEK_SOURCES.map((s) => s.id));
    for (const r of FEK_RULES) for (const s of r.src) expect(ids.has(s), r.id).toBe(true);
    expect(FEK_RULES.map((r) => r.id)).toEqual(['serve', 'discharge', 'jail', 'apsDays', 'absence', 'leaveKan', 'leaveHon', 'leaveTap', 'leaveSick', 'leaveBlood', 'leaveOath', 'leaveFarm', 'leaveStudy', 'leaveDisaster', 'leaveRare', 'leavePersonal', 'leaveDanger', 'leaveParent', 'leaveFree', 'leaveOnDuty', 'leaveCommon', 'leavePro', 'leaveOba', 'punLevels', 'punOrder', 'ranks', 'rankSide', 'apalDue', 'measureSingle', 'measureMother', 'measureCustody', 'measureSpouse', 'measurePreg', 'measureIvf', 'measureParent', 'measureCouple', 'cadreKan', 'cadreAmd', 'cadreSmall', 'cadreStudy', 'cadreSick']);
    expect(NO_FEK).toHaveLength(6);
    expect(FEK_CHECKED).toBe('2026-12-23');
  });
  it('every «go» opens a real view and section', () => {
    const sections = SET_SECTIONS.map(([t]) => t);
    for (const r of FEK_RULES) {
      if (!r.go) continue;
      expect(SCREEN_IDS, r.id).toContain(r.go.view);
      if (r.go.view === 'templates') expect(sections, r.id).toContain(r.go.params?.tab);
    }
  });
  it('the numbers of the page are the numbers of the app', () => {
    const takes = (id: string) => fekRule(id)!.takes;
    const kan = defaultRule(kindKey('Κανονική'), '');
    expect(kan.earn).toMatchObject({ days: 3, months: 2 });
    expect(takes('leaveKan')).toContain('3 μέρες ανά 2 μήνες, το πολύ ' + kan.max);
    expect(takes('leaveHon')).toContain(String(defaultRule(HON_KEY, '').max));
    expect(takes('leaveTap')).toContain('2 μέρες');
    expect(defaultRule(TAP_KEY, '').earn).toEqual({ k: 'border', days: 2 });
    expect(defaultRule(SICK_KEY, '').asService).toMatchObject({ days: 3, months: 2 });
    expect(takes('leaveSick')).toContain('3 μέρες ανά 2 μήνες');
    expect(takes('leaveCommon')).toContain(commonPerMonth({}) + ' μέρες');
    expect(defaultRule(SHORT_KEY, '', 'pro').earn).toMatchObject({ days: 10 });
    expect(takes('leavePro')).toBe('Κανονική 30 τον χρόνο, μικρής διάρκειας 10');
    expect(takes('leaveOba')).toBe('Κανονική 30, μικρής διάρκειας 10, αναρρωτική 30, για κάθε έτος ανακατάταξης');
    expect(takes('serve')).toBe(`${newServe({})} μήνες, ${newServe({ border: { from: '2026-01-01' } })} στην παραμεθόριο· επιλογές και 3, 6, 8 και 14`);
    expect(takes('jail')).toContain(String(JAIL_FREE));
    expect([sideOfRow(undefined, 'Δεκανέας', 'Δεκανείς'), sideOfRow(undefined, 'Ανθυπασπιστής', 'Ανθυπασπιστές')]).toEqual(['nco', 'off']);
  });
  it('the leave kinds that have a row', () => {
    expect(leaveRuleId('con', kindKey('Κανονική'))).toBe('leaveKan');
    expect(leaveRuleId('con', kindKey('Ειδική'))).toBeUndefined();
    expect(leaveRuleId('con', kindKey('ΓΟΝΙΚΗ'))).toBeUndefined();
    expect(leaveRuleId('pro', SHORT_KEY)).toBe('leavePro');
    expect(leaveRuleId('oba', SICK_KEY)).toBe('leaveOba');
    expect(leaveRuleId('pro', SICK_KEY)).toBeUndefined();
  });
  it('the tip says the ΦΕΚ and the article', () => {
    expect(fekTip(fekRule('leaveKan')!)).toBe('ΦΕΚ Β΄ 2808/2016, άρθρο 29');
    expect(fekTip(fekRule('ranks')!)).toBe('ΦΕΚ Α΄ 3/2026 (άρθρα 32, 57, 306), Β΄ 5690/2026, Β΄ 5727/2026');
  });
  it('the guide page is last, has one table row for each rule and the last check date', () => {
    const t = GUIDE[GUIDE.length - 1];
    expect(t).toMatchObject({ id: 'fek', group: 'more', title: 'ΦΕΚ' });
    expect(visibleLines(t.body).filter((l) => l.startsWith('| **'))).toHaveLength(FEK_RULES.length);
    expect(t.body).toContain('Τελευταίος έλεγχος των ΦΕΚ: 23/12/2026.');
    expect(t.body).toContain('## Χωρίς δημόσιο ΦΕΚ');
  });
  it('a rule of a closed function has no row on the page', () => {
    const text = (id: 'cadre' | 'people' | 'weapons') =>
      visibleLines(GUIDE[GUIDE.length - 1].body, guideView({ hide: setupHide(id) }).line).join('\n');
    expect(text('cadre')).toContain('Νέοι βαθμοί 2027');
    // «Κανονική» alone is also a word of the cadre rows, so the row of the soldiers is checked by its title
    expect(text('cadre')).not.toMatch(/θητεία|Κανονική άδεια|ΤΑΠ|εξοδούχων|Ώρες και ανάπαυση/);
    expect(text('people')).toContain('Μήνες θητείας');
    expect(text('people')).not.toContain('Νέοι βαθμοί 2027');
    expect(text('weapons')).toContain('Χρέωση οπλισμού');
    expect(text('weapons')).not.toContain('Ποσοστά εξοδούχων');
  });
});
