// The «Οδηγός χρήσης» with closed functions («Λειτουργίες», step 5): no topic, line or link of a closed function; with
// everything open the guide is as before and no mark shows.
import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/renderer/guideText';
import { guideView, visibleLines } from '../src/renderer/guideShown';
import { GUIDE_TITLES, topicFor } from '../src/renderer/guideTopic';
import { parseGuide, plain, searchGuide } from '../src/renderer/pages/guide/model/view';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import type { ClosedWord } from './support/leak';

const one = (...ids: string[]) => [HIDE_V2, ...ids];
const CASES: [string, string[], ClosedWord[]][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'hd']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
  ['only Οπλισμός closed', one('weapons'), ['weapons']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Άδειες closed', one('records.leave'), ['records']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
  ['only Στρατιώτες closed', one('people', 'guard', 'outs', 'records.req', 'weapons', 'hkai', 'hd'), ['people']],
];

/** Lines that speak only about one function: they must leave with it. */
const ONLY: Record<ClosedWord, string[]> = {
  people: ['Δικαίωμα ΔΝ', 'Βάλε το προσωπικό.', 'Κανόνες αδειών στρατιωτών', 'Βαθμός και όπλο πριν το όνομα'],
  cadre: ['πέρασε τα στελέχη με ονόματα', 'Στελέχη. Η στήλη λέει'],
  guard: ['Υπηρεσίες αύριο', 'Συμπλήρωσε αυτόματα», κοίτα', 'Θέσεις στις Υπηρεσίες'],
  hkai: ['Κοίτα τους αριθμούς και συμπλήρωσε', 'Αν όποιος γυρίζει την ίδια μέρα μετρά παρών', 'Γραμμές της ΗΚΑΙ'],
  outs: ['διάλεξε ποιοι βγαίνουν και ποιοι με ΔΝ', 'Στέρηση εξόδου'],
  weapons: ['Στις κινήσεις οπλισμού', 'Τύποι όπλων'],
  records: [],
  hd: ['Η Ημερήσια Διαταγή της επόμενης μέρας'],
};

const TOPIC_OF: Partial<Record<ClosedWord, string[]>> = {
  people: ['people', 'set-rooms'],
  cadre: ['cadre', 'set-cadre-duty'],
  guard: ['guard', 'rules', 'svc-wizard', 'set-duty'],
  hkai: ['hk-setup'],
  outs: ['outs'],
  weapons: ['weapons'],
  hd: ['hd'],
};

describe('the guide with closed functions', () => {
  it('everything open: every topic, every line, no mark left', () => {
    const view = guideView({});
    expect(GUIDE.filter((t) => view.topic(t.id))).toHaveLength(GUIDE.length);
    for (const t of GUIDE) {
      expect(visibleLines(t.body, view.line), t.id).toEqual(visibleLines(t.body));
      expect(visibleLines(t.body, view.line).join('\n'), t.id).not.toMatch(/^\s*@[a-z]/m);
      expect(visibleLines(t.body, view.line).length, t.id).toBe(t.body.split('\n').length);
    }
  });

  it('a topic of a closed function is not listed, searched or opened by F1', () => {
    const hide = setupHide('cadre');
    const view = guideView({ hide });
    // the topic «hkai» stays: it also holds the blocks of penalties and leaves
    for (const id of ['guard', 'rules', 'outs', 'hd', 'weapons', 'set-rooms', 'set-duty', 'people'])
      expect(view.topic(id), id).toBe(false);
    for (const id of ['cadre', 'basics', 'today', 'problems']) expect(view.topic(id), id).toBe(true);
    expect(searchGuide('υπηρεσίες', view).every((h) => view.topic(h.topic.id))).toBe(true);
    expect(topicFor('guard', {}, { hide })).toBe('basics');
    expect(topicFor('guard', {}, {})).toBe('guard');
    expect(GUIDE_TITLES.every(([id]) => guideView({}).topic(id))).toBe(true);
  });

  it('a title that names several functions names the open ones only', () => {
    const hkai = 'ΗΚΑΙ (και οι Ποινές, Άδειες, Αιτήσεις των Καταστάσεων)';
    const own = 'Δικά μου πεδία (Στρατιώτες και Στελέχη)';
    expect(guideView({}).title('hkai', hkai)).toBe(hkai);
    expect(guideView({}).title('own-fields', own)).toBe(own);
    expect(guideView({ hide: setupHide('guard') }).title('hkai', hkai)).toBe('Άδειες');
    expect(guideView({ hide: one('records.pun') }).title('hkai', hkai)).toBe(
      'ΗΚΑΙ (και οι Άδειες, Αιτήσεις των Καταστάσεων)',
    );
    expect(guideView({ hide: setupHide('people') }).title('own-fields', own)).toBe('Δικά μου πεδία (Στρατιώτες)');
  });
  it('a marked line leaves with its function; a hidden heading takes its block; steps count again', () => {
    const body = '1. α\n@outs 2. β\n3. γ\n\n@hkai ## Τίτλος\nμέσα\n## Άλλο\nμένει';
    const line = guideView({ hide: one('outs', 'hkai') }).line;
    expect(parseGuide(body, line)).toEqual([
      { t: 'ol', items: ['α', 'γ'] },
      { t: 'h', text: 'Άλλο' },
      { t: 'p', text: 'μένει' },
    ]);
    expect(guideView({ hide: one('outs') }).line('outs,hkai')).toBe(true);
  });

  it.each(CASES)('%s: no topic and no line about it', (_, hide, closed) => {
    const view = guideView({ hide });
    const topics = GUIDE.filter((t) => view.topic(t.id));
    const text = topics.flatMap((t) => visibleLines(t.body, view.line).map(plain)).join('\n');
    expect(closed.flatMap((w) => ONLY[w].filter((line) => text.includes(line)))).toEqual([]);
    const gone = closed.flatMap((w) => TOPIC_OF[w] ?? []);
    expect(topics.map((t) => t.id).filter((id) => gone.includes(id))).toEqual([]);
  });

  it('everything open: each of those lines is in the guide', () => {
    const text = GUIDE.flatMap((t) => visibleLines(t.body).map(plain)).join('\n');
    expect(Object.values(ONLY).flatMap((lines) => lines.filter((l) => !text.includes(l)))).toEqual([]);
  });
});
