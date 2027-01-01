// @vitest-environment jsdom
// «Αναλύσεις» with closed functions: every view, panel and window of the page is opened for each closed function, and none
// says it (SLOW tier: about 10 s for each case; the rules themselves are in closed-tables.test.ts).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { closing, pageViews, world } from './support/closed-tables-world';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { $, $$, open, press, setUp, show, tearDown } from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

interface Case {
  name: string;
  hide: string[];
  words: readonly ClosedWord[];
  also?: RegExp;
}

const CASES: Case[] = [
  { name: 'guard', hide: closing('guard'), words: ['guard'] },
  { name: 'outs', hide: closing('outs'), words: ['outs'] },
  { name: 'weapons', hide: closing('weapons'), words: ['weapons'] },
  { name: 'hkai', hide: closing('hkai'), words: ['hkai'] },
  { name: 'records.leave', hide: closing('records.leave'), words: [], also: /άδει(?!ασμα)|αναρρωτικ/i },
  { name: 'records.med', hide: closing('records.med'), words: [], also: /ιατρικ|ΣΤΕΠ/ },
  { name: 'cadre', hide: closing('cadre'), words: ['cadre'] },
  { name: 'people', hide: closing('people', 'guard', 'outs', 'records.req'), words: ['people', 'guard', 'outs'] },
  { name: 'setup cadre', hide: setupHide('cadre'), words: ['people', 'guard', 'hkai', 'outs', 'weapons'] },
  { name: 'setup people', hide: setupHide('people'), words: ['cadre'] },
];

/** The words of the table of the cadre duties («Υπηρεσίες στελεχών»), exact lines. */
const CADRE_DUTY_WORDS =
  /^(Υπηρεσία στελέχους|(Σύνολο )?\d+ υπηρεσίες|Ομάδα της υπηρεσίας|Μέρες χωρίς υπηρεσία πριν|Τι θέλεις να βλέπεις για κάθε υπηρεσία στελέχους;|Τι μετρά η στήλη (Υπηρεσία στελέχους|Ομάδα της υπηρεσίας|Μέρες χωρίς υπηρεσία πριν))$/;

const TABS = ['rows', 'cols', 'period', 'view', 'filters', 'sort', 'compare'];

/** The columns of the cadre duties in the list of columns of «Στέλεχος» and their family, exact lines. */
const CADRE_DUTY_COLS =
  /^(Μία στήλη για κάθε υπηρεσία στελεχών|(Τι μετρά η στήλη )?(24ωρες υπηρεσίες|Μέρες «Δεν θέλει υπηρεσία»|Υπηρεσίες τον μήνα, το πολύ))$/;

/** Every panel of the open view. */
async function walk(look: () => void) {
  look();
  if (!$('.tv__tools')) return;
  for (const tab of TABS) {
    await open(tab);
    look();
    await press($('.tv__close'));
  }
}

describe('closed functions on every panel of the tables page', () => {
  it.each(CASES)(
    '$name: no view, panel or window says it',
    async (c) => {
      const state = world(c.hide);
      const leaks = new Set<string>();
      let at = '';
      let data = false;
      const look = () => {
        const body = document.body.cloneNode(true) as HTMLElement;
        // the lines of a table of things are the records themselves (a holder's name, a status kind): not words of the page
        if (data) for (const t of body.querySelectorAll('.tv__t tbody')) t.remove();
        const html = body.innerHTML;
        const lines = leaksOf(html, state, c.words);
        if (c.also)
          lines.push(
            ...textsOf(html)
              .split('\n')
              .filter((line) => c.also!.test(line)),
          );
        for (const line of lines) {
          // the duties of the cadre are a function of their own: the cadre table keeps them while the cadre is open
          if (
            /^([^«]*στήλη |Δείξε το ως: )?(Υπηρεσίες|Τελευταία υπηρεσία|Στελέχη σε υπηρεσία)$/.test(line) &&
            /cadre|switch|new/.test(at) &&
            !c.words.includes('cadre')
          )
            continue;
          // the same for their table of things, where the lines can say only «υπηρεσία»
          if (CADRE_DUTY_WORDS.test(line) && (at === 'v-cduty' || at === 'new') && !c.words.includes('cadre')) continue;
          if (CADRE_DUTY_COLS.test(line) && at === 'new' && !c.words.includes('cadre')) continue;
          leaks.add(at + ' | ' + line);
        }
      };
      for (const v of pageViews(state)) {
        at = v.id;
        data = v.def.row.by === 'thing';
        await show({ tvw: v.id }, state);
        await walk(look);
        tearDown();
      }
      at = 'switch';
      // the first view stays behind the windows
      data = pageViews(state)[0]?.def.row.by === 'thing';
      await show({ tvs: '1' }, state);
      look();
      at = 'new';
      // the lines of the guide's table are records, as in a table of things
      data = true;
      await press($$('button').find((b) => b.textContent === '+ Νέα προβολή'));
      look();
      // every kind of line of the guide, and every step of each
      const kinds = () => $$('.tv__panel--guide .tv__pick');
      for (let i = 0; i < kinds().length; i += 1) {
        await press(kinds()[i]);
        look();
        for (const tab of ['cols', 'period', 'view']) {
          await press($('#tv-tab-' + tab));
          look();
        }
        await press($('#tv-tab-rows'));
      }
      expect([...leaks]).toEqual([]);
    },
    60_000,
  );
});
