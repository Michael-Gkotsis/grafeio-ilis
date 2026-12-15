// PE.5: every labelled field of the main data forms has a tip, or is on the list of fields that need none.
// Purpose: renders the soldier form (new and edit), the cadre card (new and edit), «Δήλωση κατάστασης» (3 steps, a penalty, a ΣΤΕΠ),
//   «Νέα υπηρεσία» (the edit form with every section) and Ρυθμίσεις › Μονάδα, and reads each `.field__label`. A new field in one of
//   these forms fails here until it gets a tip (shared/lib/fieldTips.ts) or its label is added to NO_TIP with the reason.
// Does NOT: click; the F1 / Esc / mouse rules are in test/pe5-tips.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { pickRows, el, type Rows } from './support/dialog-fixtures';
import { FORMS_CASES } from './support/dialog-cases-forms';
import { SHELL_CASES } from './support/dialog-cases-shell';
import { DeclareStatusDialog } from '../src/renderer/screens/people';
import { TemplatesScreen } from '../src/renderer/screens/settings';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';
import type { SourceBook } from '../src/shared/api';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

/** Labels with no tip, each with the reason: the name says all, a help line is already under the field, or a plain date or time. */
const NO_TIP = new Set([
  'Επώνυμο',
  'Επώνυμο *',
  'Όνομα',
  'Όνομα *',
  'Πατρώνυμο',
  'Τηλέφωνο',
  'Σημειώσεις', // names and notes: nothing to add
  'Από',
  'Έως',
  'Έως (προαιρετικό)',
  'Ώρα αναχώρησης',
  'Ώρα επιστροφής', // dates and times: a help line is under them
  'Τύπος',
  'Αριθμός όπλου',
  'Οπλοβ.',
  'Θέση', // the weapon block of the cadre card has its own tip on the title
  'Ημερομηνία τιμωρίας',
  'Αντιστοιχεί στην υπηρεσία στελεχών',
  'Όπλο',
  'Δικό σου', // the choice says it
  'Μονάδα στον τίτλο της ΗΚΑΙ',
  'Τόπος (υπογραφές)',
  'Κεφαλίδα της ΗΚΑΙ (2 γραμμές πάνω αριστερά)', // the label is the whole answer
  'Τύπος μονάδας', // its help line says what changes
  'Ώρα εισαγωγής',
  'Ώρα εξόδου', // times of a hospital: the help line is under them
  'Είδος άδειας',
  'Μέρες τη χρονιά',
  'Την καταναλώνουν οι καταστάσεις', // the leave-kind card of the same screen: own help line
]);

let world: H.World;
let rows: Rows;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
  rows = pickRows(world, (await mockApi().srcRead('people')) as SourceBook);
});

/** `[label text, has a tip]` of every `.field__label` in the markup. */
function labelsOf(html: string): [string, boolean][] {
  const out: [string, boolean][] = [];
  for (const m of html.matchAll(/<(label|span|legend)\b([^>]*class="field__label[^"]*"[^>]*)>([\s\S]*?)<\/\1>/g)) {
    const text = m[3]
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    out.push([text, /data-ftip=|data-tip=/.test(m[2])]);
  }
  return out;
}

const caseHtml = (name: string): string => {
  const c = [...FORMS_CASES, ...SHELL_CASES].find((x) => x.name === name);
  if (!c) throw new Error('no case ' + name);
  return H.renderIn(world, c.view ?? 'home', c.params ?? {}, c.build(world, rows));
};
const settings = (tab: string) =>
  H.renderIn(world, 'templates', { tab }, createElement(TemplatesScreen as ComponentType<object>));
const declare = (initial: object) =>
  H.renderIn(world, 'home', {}, el(DeclareStatusDialog, { initial, onClose: () => {} }));

const FORMS: [string, () => string][] = [
  ['soldier edit', () => caseHtml('people-EditPersonDialog')],
  ['soldier new', () => caseHtml('people-NewPersonDialog')],
  ['cadre edit', () => caseHtml('cadre-CadreDialog-edit')],
  ['cadre new', () => caseHtml('cadre-CadreDialog-new')],
  ['declare step 1', () => caseHtml('people-DeclareStatusDialog-step1-person')],
  ['declare step 2', () => caseHtml('people-DeclareStatusDialog-step2-status')],
  ['declare step 3 (ΕΥ)', () => caseHtml('people-DeclareStatusDialog-step3-dates')],
  ['declare penalty', () => declare({ pids: [rows.person.id], type: 'PUN', from: H.TODAY })],
  ['declare ΣΤΕΠ', () => declare({ pids: [rows.person.id], type: 'STEP', from: H.TODAY })],
  ['declare hospital', () => declare({ pids: [rows.person.id], type: 'NOS', from: H.TODAY })],
  ['new service', () => caseHtml('guard-AddBlockDialog')],
  ['edit service', () => caseHtml('settings-EditBlockDialog')],
  ['settings unit', () => settings('unit')],
];

describe('PE.5 every field of the main forms has a tip', () => {
  it.each(FORMS)('%s', (_name, render) => {
    const labels = labelsOf(render());
    expect(labels.length).toBeGreaterThan(0);
    const missing = labels.filter(([text, tip]) => !tip && !NO_TIP.has(text)).map(([t]) => t);
    expect(missing).toEqual([]);
  });

  it('every tip id is used by a form in src/renderer', () => {
    const src = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
        d.isDirectory()
          ? src(`${dir}/${d.name}`)
          : /\.tsx?$/.test(d.name) && d.name !== 'fieldTips.ts'
            ? [readFileSync(`${dir}/${d.name}`, 'utf8')]
            : [],
      );
    const all = src('src/renderer').join('\n');
    const unused = Object.keys(FIELD_TIPS).filter(
      (id) => !all.includes("'" + id + "'") && !all.includes('"' + id + '"'),
    );
    expect(unused).toEqual([]);
  });

  it('a label with a tip keeps its text (the «?» is CSS, not markup)', () => {
    const html = caseHtml('people-EditPersonDialog');
    expect(html).not.toMatch(/data-ftip="[^"]*"[^>]*>[^<]*\?<\/label>/);
    expect(html).toMatch(/<label[^>]*data-ftip=[^>]*>\s*ΑΣΜ\s*<\/label>/);
  });
});
