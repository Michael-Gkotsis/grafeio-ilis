// The walk of the styles-diff tool: which states are captured (bench/ui/styles-diff.mjs).
//
// Purpose: list GROUPS, one per screen (and per risky dialog flow), each a function that drives a Session through the
//   screen, its tabs, its filters and the dialogs/sheets that open only after a click: the 18 sites that SSR cannot
//   reach (test/__snapshots__/screens/COVERAGE.md) plus the local-state tabs (person/cadre sheet tabs, ΗΚΑΙ
//   Μπροστά/Πίσω, Υπηρεσίες Έλεγχος).
// Does NOT: capture or compare (styles-kit.mjs, styles-report.mjs). It never clicks a confirm button (the seeded state
//   is not saved to); the few groups that change local draft state (empty a day, tick all outs) are separate groups,
//   and every group starts from a fresh page load.
// Why: a state that is not walked is a state a structural or CSS PR can break unseen. Selectors are class names and
//   visible Greek texts from the source (no test ids exist). When a text changes, the state appears as "could not be
//   opened" in the report instead of failing silently, and the diff flags it if only one side could open it.
// Filters: «segments» = every `[aria-pressed]` button of `.main` (segmented controls, chips, date bars) is clicked once;
//   at most MAX_SEG (3) per control, and the per-row ΕΝΤΟΣ/ΕΚΤΟΣ switches of the weapons list are left out.
// Run: not run directly; imported by styles-diff.mjs.
import { ownOffice } from '../own-office.mjs';

const MAX_SEG = 3;

/** Clicks each tab of the FIRST tablist inside `scope`, capturing after each (labels carry seeded counts). `close: false` keeps a sheet open. */
async function tabs(S, scope = '.main', prefix = 'tab', close = true) {
  const list = S.page.locator(`${scope} [role=tablist]`).first();
  const labels = (await list.locator('[role=tab]').allTextContents()).map(t => t.trim());
  for (const [i, label] of labels.entries()) {
    await S.state(`${prefix} ${i + 1} ${label}`, () => list.locator('[role=tab]').nth(i).click(), { close });
  }
}

/**
 * Clicks every unpressed `[aria-pressed]` button of `.main` once (max MAX_SEG per control) and captures it; the
 * originally pressed sibling is clicked again afterwards so the next one starts from the default.
 */
async function segments(S, prefix = 'filter') {
  const sel = '.main [aria-pressed]:not(.wstate__sw)';
  const plan = await S.page.locator(sel).evaluateAll((els, max) => {
    const seen = new Map();
    return els.map((e, k) => {
      const nth = (seen.get(e.parentElement) || 0) + 1;
      seen.set(e.parentElement, nth);
      const home = [...e.parentElement.children].find(c => c.getAttribute('aria-pressed') === 'true');
      return { k, ok: e.getAttribute('aria-pressed') !== 'true' && nth <= max, label: e.textContent.trim().slice(0, 24), home: els.indexOf(home) };
    }).filter(x => x.ok);
  }, MAX_SEG);
  for (const { k, label, home } of plan) {
    await S.state(`${prefix} ${k} ${label}`, () => S.clickOn(sel, k), { close: false });
    if (home >= 0) await S.clickOn(sel, home).catch(() => {});
  }
}

const screen = (name, extra, flags = {}) => ({
  name, ...flags,
  run: async S => { await S.nav(name); await S.snap('screen'); if (extra) await extra(S); }
});

// a table row on desktop widths, a card (`.pcard`) at phone width
const firstRow = S => S.page.locator('.ptable--roster .ptable__row, .pcard').first().click();
const withRow = (S, label) => S.dialog(label, () => firstRow(S), { sheet: true, close: false });

// ---------------------------------------------------------------------------------------------- screens

// the menu entry «Δυναμολόγιο» is called «Στρατιώτες» since main #369: the old name opened nothing, so the group was never walked
const people = screen('Στρατιώτες', async S => {
  await segments(S);
  await withRow(S, 'person sheet');
  await tabs(S, '.ui-sheet', 'sheet tab', false);
  // «Εξαγωγή καρτέλας…» (features/card-export): the window of the card, over the sheet (the base build has no such button)
  await S.dialog('card export dialog', () => S.click('Εξαγωγή καρτέλας…', '.ui-sheet'));
  // main #429: «Διαγραφή…» of a soldier (features/person-delete)
  await S.dialog('person delete dialog', () => S.click('Διαγραφή…', '.ui-sheet'));
  await S.closeLayers();
  // PR 2.1: «Εκτός δύναμης…» of the card (features/leave-strength; the same window opens from «Επιλογή…» of the list)
  await withRow(S, 'person sheet (leave)');
  await S.dialog('leave strength dialog', () => S.click('Εκτός δύναμης…', '.ui-sheet'));
  await S.closeLayers();
  // PR 2.4: «Επιλογή» → «Υπηρεσίες…» (features/skip-many; the base build has no such window, so both sides skip it)
  await S.dialog('skip many dialog (Επιλογή)', async () => {
    for (const m of await S.page.locator('.more__btn').all()) {
      await m.click();
      const it = S.page.locator('[role=menuitem]').filter({ hasText: 'Επιλογή…' });
      if (await it.count()) { await it.first().click(); break; }
      await m.click();
    }
    await S.click('Όλοι όσοι φαίνονται');
    await S.click('Υπηρεσίες…');
  });
  await S.closeLayers();
  // UX v2 step 2: step 2 of the declaration as it opens (six large choices; before: the whole list)
  await S.dialog('declare status step 2 (Τι)', async () => {
    await S.click(/^(\+ )?(Δήλωσε )?κατάσταση/i);
    await S.page.locator('.ui-dialog input[role=combobox]').fill('ΔΟΚΙΜΙΟΣ Β');
    await S.page.locator('.picker__list li[role=option]').first().click();
    await S.page.locator('.ui-dialog__head h2').click();
    await S.click('Συνέχεια', '.ui-dialog');
  });
  await S.closeLayers();
  await S.dialog('declare status step 4 (Τι θα αλλάξει)', async () => {
    await S.click(/^(\+ )?(Δήλωσε )?κατάσταση/i);   // the label is shortened at narrower widths
    await S.page.locator('.ui-dialog input[role=combobox]').fill('ΔΟΚΙΜΙΟΣ Β');
    await S.page.locator('.picker__list li[role=option]').first().click();
    await S.page.locator('.ui-dialog__head h2').click();   // closes the picker list that covers the footer
    await S.click('Συνέχεια', '.ui-dialog');
    // UX v2 step 2: step 2 starts with six tiles; the search box (same id before and after) opens the list
    await S.page.locator('#dsq').fill('Κανονική');
    await S.page.locator('.stpick__opt').filter({ hasText: 'Κανονική' }).first().click();
    await S.click('Συνέχεια', '.ui-dialog');
  });
  // «Δυναμολόγιο»: the save-list and new-soldier dialogs, and the «Ημερολόγιο κωλυομένων» cell and codes dialogs
  await S.dialog('new soldier dialog', () => S.click(/^\+ (Νέος )?στρατιώτης/i));
  await S.dialog('save list dialog', async () => {
    await S.page.locator('input[aria-label="Αναζήτηση στη λίστα"]').fill('Δ');
    await S.click('☆ Αποθήκευση');
  });
  await S.page.locator('input[aria-label="Αναζήτηση στη λίστα"]').fill('');
  await S.tab('Ημερολόγιο κωλυομένων');
  await S.dialog('imer cell dialog', () => S.page.locator('td.imer__c').first().click());
  await S.dialog('imer codes dialog', () => S.click('Κωδικοί…'));
  await S.tab('Λίστα');
  // main #434: tabs() also captures the «Ημερολόγιο μήνα» tab of the soldiers
  await tabs(S);
  // main #438: «Υπηρεσία…» from a duty cell of the «Ημερολόγιο μήνα» (the base build has no such tab)
  if (await S.page.locator('.main [role=tab]').filter({ hasText: 'Ημερολόγιο μήνα' }).count()) {
    await S.tab('Ημερολόγιο μήνα');
    const cell = S.page.locator('[data-month-cal] td.mg-duty').first();
    if (await cell.count()) {
      await S.dialog('month calendar: duty dialog (Υπηρεσία…)', async () => {
        await cell.click();
        await S.page.locator('.mg-menu__it').filter({ hasText: 'Υπηρεσία…' }).first().click();
      });
    }
    // PE.2: the search and the filter bar (the base build has no `.findbar`): a typed search, then the open list of «Κατάσταση»
    if (await S.page.locator('.findbar__q').count()) {
      await S.state('month calendar: search', async () => { await S.page.locator('.findbar__q').fill('Α'); await S.quiet(); await S.page.locator('.findbar__q').fill(''); });
      await S.state('month calendar: Κατάσταση list', async () => { await S.page.locator('.findbar__q').fill(''); await S.page.locator('.findbar .ui-dd').last().click({ timeout: 4000 }); await S.quiet(); });
    }
    await S.tab('Λίστα');
  }
}, { phone: true });

const cadre = screen('Στελέχη', async S => {
  await withRow(S, 'cadre sheet');
  await tabs(S, '.ui-sheet', 'sheet tab', false);
  // «Εξαγωγή καρτέλας…» (features/card-export): the window of the card, over the sheet (the base build has no such button)
  await S.dialog('card export dialog', () => S.click('Εξαγωγή καρτέλας…', '.ui-sheet'));
  await S.dialog('cadre leave dialog', () => S.click('Εκτός δύναμης…', '.ui-sheet'));
  await S.closeLayers();
  await withRow(S, 'cadre sheet (delete)');
  await S.dialog('cadre delete dialog', async () => { await S.tab('Στοιχεία', '.ui-sheet'); await S.click('Διαγραφή στελέχους', '.ui-sheet'); });
  await S.closeLayers();
  // Ranks 2027: the window «Νέοι βαθμοί 2027» (features/new-ranks; a row of «Περισσότερα ▾»)
  await S.dialog('new ranks dialog (Νέοι βαθμοί 2027)', async () => { await S.tab('Λίστα'); await S.click('Νέοι βαθμοί 2027', '.main'); });
  await S.closeLayers();
  // main #341/#342: the leave plan view (month grid) next to the list; the «Άδειες και απαλλαγές» sheet tab is walked by tabs() above
  await S.state('leave plan view', () => S.tab('Πρόγραμμα αδειών'));
  // PR 2.35: the cadre duties live in the tab «Υπηρεσίες στελεχών» with three parts: Μήνας (the grid), Ομάδες (the board), Όρια (the old settings card)
  await S.state('cadre duties: Μήνας', () => S.tab('Υπηρεσίες στελεχών'));
  // PA.5: the part «Ποιος κάνει τι» (members × services, the filter «Μόνο με μέτρα», a press on a «Ναι / Όχι» cell)
  await S.state('cadre duties: Ποιος κάνει τι', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Ποιος κάνει τι$/, '.main .ui-seg'); });
  await S.state('cadre duties: Ποιος κάνει τι, μόνο με μέτρα', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Ποιος κάνει τι$/, '.main .ui-seg'); const c = S.page.locator('.cwho__only input'); if (await c.count()) { await c.check({ timeout: 4000 }); await S.quiet(); await c.uncheck(); } });
  // PA.6a: the part «Σ.Ι. και καταστάσεις» (two tables, then «Με λόγια»)
  await S.state('cadre duties: Σ.Ι. και καταστάσεις', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Σ\.Ι\. και καταστάσεις$/, '.main .ui-seg'); });
  await S.state('cadre duties: Σ.Ι. και καταστάσεις, με λόγια', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Σ\.Ι\. και καταστάσεις$/, '.main .ui-seg'); await S.click(/^Με λόγια$/, '.main .ui-seg'); });
  // the duty check of a period: the four splits (the base build has no such part)
  for (const by of ['Ανά υπηρεσία', 'Ανά μέρα', 'Ανά εβδομάδα', 'Ανά μήνα'])
    await S.state('cadre duties: Έλεγχος, ' + by, async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Έλεγχος$/, '.main .ui-seg'); await S.click(new RegExp('^' + by + '$'), '.main .dtot'); });
  await S.state('cadre duties: Ομάδες', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Ομάδες$/, '.main .ui-seg'); });
  await S.state('cadre duties: Ομάδες, menu «Βάλ\' τον στην ομάδα…»', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Ομάδες$/, '.main .ui-seg'); const b = S.page.locator('.cdboard__col--all .more button').first(); if (await b.count()) { await b.click({ timeout: 4000 }); await S.quiet(); } });
  await S.state('cadre duties: Όρια', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Όρια$/, '.main .ui-seg'); });
  await S.state('cadre duties: Όρια, Άλλαξε', async () => { await S.tab('Υπηρεσίες στελεχών'); await S.click(/^Όρια$/, '.main .ui-seg'); const sum = S.page.locator('.cdset__sum').first(); if (await sum.count()) { await sum.click({ timeout: 4000 }); await S.quiet(); } });
  // UX v2 step 5: a picked day gives the bar «Τι κάνεις με αυτές τις μέρες» under the grid (base: a menu next to the days)
  // PA.4: Στελέχη › «Ευεργετικά Μέτρα» (the list of measures, the open measure with its members, the two windows)
  await S.state('cadre measures tab', () => S.tab('Ευεργετικά Μέτρα'));
  await S.dialog('cadre measures: new measure dialog', async () => { await S.tab('Ευεργετικά Μέτρα'); await S.click('+ Νέο μέτρο', '.main'); });
  await S.closeLayers();
  await S.dialog('cadre measures: add member dialog', async () => { await S.tab('Ευεργετικά Μέτρα'); await S.click('+ Βάλε στέλεχος', '.main'); });
  await S.closeLayers();
  await S.state('leave plan: picked day', async () => { await S.tab('Πρόγραμμα αδειών'); await S.page.locator('.mg-table tbody tr[data-row] td[data-i]').first().click({ timeout: 4000 }); await S.quiet(); });
  // PE.2: the same search bar on the leave plan (a typed search narrows the rows)
  await S.state('leave plan: search', async () => { await S.tab('Πρόγραμμα αδειών'); const q = S.page.locator('.findbar__q'); if (await q.count()) { await q.fill('Α'); await S.quiet(); await q.fill(''); } });
});

const guard = screen('Υπηρεσίες', async S => {
  await segments(S);
  await S.dialog('preview dialog (Προεπισκόπηση)', () => S.click(/Προεπισκόπηση|Δες το χαρτί/));
  // UX v2 step 2: «Βάλε άτομο» / «Άλλαξε» of a seat open the picker «Ποιος μπαίνει στη θέση;»
  const empty = S.page.locator('.main .post.is-empty .post__acts button');
  if (await empty.count()) await S.dialog('seat picker (empty seat)', () => empty.first().click());
  const change = S.page.locator('.main .post:not(.is-empty) .post__acts button').filter({ hasText: 'Άλλαξε' });
  if (await change.count()) {
    await S.dialog('seat picker (filled seat, with the people who cannot)', async () => {
      await change.first().click();
      await S.page.locator('.seat-pick__hd button').last().click();
    });
    // main #436: «Ανταλλαγή με άλλη μέρα…» (the base build has no such button)
    await S.dialog('swap duties dialog (Ανταλλαγή υπηρεσιών)', async () => {
      await change.first().click();
      await S.click('Ανταλλαγή με άλλη μέρα');
    });
  }
  // main #328: the next auto-fill only from some rooms (the base build has no such button)
  if (await S.page.locator('.main .rooms-btn').count()) await S.dialog('rooms dialog (Θάλαμοι)', () => S.page.locator('.main .rooms-btn').first().click());
  // UX v2 step 2: the same button is a row of «Περισσότερα ▾»
  else if (await S.page.locator('.main .more__btn').count()) await S.dialog('rooms dialog (Θάλαμοι)', () => S.click('Συμπλήρωσε μόνο από θαλάμους'));
  await tabs(S);
  await S.state('check: list', () => S.tab('Έλεγχος'));
  await segments(S, 'check filter');
  // «Σύνολα περιόδου»: the four splits of the duty check of a period
  for (const by of ['Ανά υπηρεσία', 'Ανά μέρα', 'Ανά εβδομάδα', 'Ανά μήνα'])
    await S.state('check: totals, ' + by, async () => { await S.tab('Έλεγχος'); await S.click(/^Σύνολα περιόδου$/, '.main .ui-seg'); await S.click(new RegExp('^' + by + '$'), '.main .dtot'); });
  // main #420: «Υπηρεσίες του μήνα με το χέρι» (the base build has no such button)
  const hand = S.page.locator('.main button').filter({ hasText: 'Γράψε με το χέρι' });
  if (await hand.count()) await S.dialog('check: duties by hand', () => hand.first().click());
}, { phone: true });

const guardClear = {
  name: 'Υπηρεσίες (άδεια μέρα)',
  run: async S => {
    await S.nav('Υπηρεσίες');
    await S.dialog('clear-day question', () => S.click('Άδειασε τη μέρα'));
    await S.click('Άδειασε τη μέρα');
    await S.page.locator('.ui-dialog button').filter({ hasText: /^Ναι/ }).click();
    await S.quiet();
    await S.snap('emptied day');
    const pick = async (q, n = 0) => {
      await S.page.locator('.post.is-empty .post__acts button').nth(n).click();
      await S.page.locator('.seat-pick__search').fill(q);
      await S.page.locator('.seat-pick__row button').first().click();
    };
    // UX v2 step 2: the picker of an empty seat, and the same with the people who cannot
    await S.dialog('seat picker (empty seat)', () => S.page.locator('.post.is-empty .post__acts button').first().click());
    await S.dialog('seat picker (people who cannot)', async () => {
      await S.page.locator('.post.is-empty .post__acts button').first().click();
      await S.page.locator('.seat-pick__hd button').last().click();
    });
    await S.dialog('force dialog: not allowed', () => pick('ΔΟΚΙΜΙΟΣ Α'));
    await pick('ΔΟΚΙΜΙΟΣ Β');
    await S.dialog('force dialog: already in another seat', () => pick('ΔΟΚΙΜΙΟΣ Β'));
  }
};

const guardWho = {
  name: 'Υπηρεσίες (ποιος κάνει τι)',
  run: async S => {
    await S.nav('Υπηρεσίες'); await S.tab('Ποιος κάνει τι');
    await S.dialog('who-does question', () => S.page.locator('.whod__cell.is-auto:not(.is-on)').first().click());
    // PR 2.4: the room button «Χωρίς υπηρεσία ως…» (features/skip-many)
    await S.dialog('who-does: skip many (room)', async () => {
      await S.page.locator('.whod .toolbar [aria-label="Θάλαμος"]').click();
      await S.page.locator('[role=option]').filter({ hasText: /^Θάλαμος 1 / }).first().click();
      await S.click('Χωρίς υπηρεσία ως…');
    });
  }
};

const guardExport = {
  name: 'Υπηρεσίες (έλεγχος πριν το Excel)',
  run: async S => { await S.nav('Υπηρεσίες'); await S.dialog('export gate', () => S.click(/Βγάλε το Excel|Αποθήκευση σε Excel/)); }
};

const outs = screen('Εξοδούχοι', segments);
const outsSave = {
  name: 'Εξοδούχοι (αποθήκευση)',
  run: async S => {
    await S.nav('Εξοδούχοι');
    await S.dialog('save plan (Τι θα αλλάξει)', async () => { await S.click(/(Βγάλε όλους|Όλοι) όσοι μπορούν/); await S.click('Αποθήκευση'); });
  }
};

const outsMore = {
  name: 'Εξοδούχοι (φίλτρα, ώρες, επιστροφές)',
  run: async S => {
    await S.nav('Εξοδούχοι');
    // UX v2 step 3: the sort is a select (before: a segmented switch); PR 2.21: the room is one chip per room
    const roomChip = S.page.getByRole('group', { name: 'Θάλαμος' });
    const pickSel = async (n, value, chip) => {
      const sel = S.page.locator('.main .outs__sel select').nth(n);
      if (await sel.count()) await sel.selectOption(value);
      else if (await S.page.locator('.main .outs--short').count()) {
        // a short window keeps the sort in «Περισσότερα» (step 8)
        await S.click(/Περισσότερα/, '.main');
        await S.click(/^Σειρά/);
      } else await S.click(chip);
    };
    await S.state('filter Δεν μπορούν, sort by name', async () => { await S.click('Δεν μπορούν'); await pickSel(1, 'name', 'Αλφαβητικά'); }, { close: false });
    await S.state('room Θ1', async () => { await S.click('Όλοι'); await roomChip.getByRole('button', { name: /^Θάλαμος 1:/ }).click(); }, { close: false });
    await S.state('row choices', async () => { await roomChip.getByRole('button', { name: 'Όλοι' }).click(); await S.page.locator('.main .orow .ui-seg button').filter({ hasText: /^Έξοδος/ }).first().click(); }, { close: false });
    await S.state('day bar edited', async () => {
      const open = S.page.getByRole('button', { name: 'Άλλαξε ώρες' });
      if (await open.count()) await open.click();
      await S.page.locator('#dbo').fill('17:30'); await S.quiet();
    }, { close: false });
    await S.state('returns list open', async () => { await S.click(/γυρίζουν/i); }, { close: false });
  }
};

// U5: «Ιατρικά» became the first tab of «Καταστάσεις». The walk runs on both sides of the diff, so it opens the menu
// entry the build has and keeps the group and state names stable.
// PA.1: the build with the group «Καταστάσεις» has the row «Ιατρικά» (the group is opened first); the older one has only «Καταστάσεις».
const navOneOf = async (S, labels) => {
  for (const label of labels) {
    if (await S.navHas(label)) return S.nav(label);
  }
  return S.nav(labels[0]);
};
// U5: Ποινές, Άδειες, Αιτήσεις were tabs of the ΗΚΑΙ; now they are tabs of «Καταστάσεις». Click the tab where it is.
// PA.1: in the new build the tab is a row of the menu group «Καταστάσεις» (the page has no top tabs on a desktop).
const statusTab = async (S, label, opts) => {
  const inTabs = () => S.page.locator('.main [role=tab]').filter({ hasText: new RegExp('^' + label) }).count();
  if (!(await inTabs()) && (await S.navHas(label))) return S.state('tab ' + opts.n + ' ' + label, () => S.nav(label), opts.flags);
  if (!(await inTabs())) await S.nav('Καταστάσεις');
  return S.state('tab ' + opts.n + ' ' + label, () => S.tab(label), opts.flags);
};

const medical = {
  name: 'Ιατρικά',
  run: async S => {
    await navOneOf(S, ['Ιατρικά', 'Καταστάσεις']); await S.snap('screen');
    await segments(S);
    await S.state('back to Τώρα', () => S.click(/^(Τώρα|Ισχύουν τώρα)/), { close: false });
    await S.dialog('end earlier (Λήξη νωρίτερα)', () => S.click(/Λήξη νωρίτερα|Τελειώνει νωρίτερα/));
  }
};

// PA.3: «Δύναμη» has the switch Στρατιώτες / Στελέχη / Όλοι (route param svWho). `segments` presses every other button once and
// comes back, so the two new views are walked here by name: the picture of each, then its own filters (counters, sex, platoons).
const strength = screen('Δύναμη', async S => {
  await segments(S);
  for (const view of ['Στελέχη', 'Όλοι']) {
    await S.state('view ' + view, () => S.click(view, '.strength__who'), { close: false });
    await segments(S, 'filter ' + view);
    await S.click('Στρατιώτες', '.strength__who');
  }
});

const hkai = {
  name: 'ΗΚΑΙ',
  phone: true,
  run: async S => {
    await S.nav('ΗΚΑΙ'); await S.snap('screen');
    // the base build still has the ΗΚΑΙ tab; U5 removed the tabs
    if (await S.page.locator('.main [role=tab]').filter({ hasText: /^ΗΚΑΙ/ }).count()) {
      await S.state('tab 1 ΗΚΑΙ', () => S.tab('ΗΚΑΙ'), { close: false });
    }
    // U13: the Μπροστά/Πίσω tabs sit in `.hkai__bar` now (no `.toolbar`); `.main` finds the same list on both sides
    await tabs(S, '.main', 'side');
    // U13: one «ονόματα ›» row open; the folded card «Συμπληρώνεις εσύ» opened (only when closed: a card that starts open stays open).
    await S.state('names row open', () => S.click(/ονόματα ›|Δες ονόματα/), { close: false });
    for (const [label, title] of [['manual card open', 'Συμπληρώνεις εσύ']]) {
      if (await S.page.locator('.main .ui-card__toggle[aria-expanded=false]').filter({ hasText: title }).count()) {
        await S.state(label, () => S.click(title), { close: false });
      }
    }
    // PC.6a: the folding card «Ρυθμίσεις της ΗΚΑΙ» is the page «ΗΚΑΙ › Στήσιμο»: its entry on the day view, a row of the states
    // table with its panel, the five tabs, the rows dialog (button of «Στελέχη ανά βαθμό» in the tab «Γραμμές»), then back to the day
    await S.state('setup page (Στήσιμο)', () => S.click(/^Στήσιμο της ΗΚΑ/), { close: false });
    await S.state('setup states panel', () => S.page.locator('.main .hkstates__pick').first().click(), { close: false });
    await S.state('setup new state', () => S.click('+ Νέα κατάσταση'), { close: false });
    await tabs(S, '.main', 'setup tab', false);
    // PC.6b: the tab «Στήλες»: the picture of the columns and the panel of the 6th heading
    await S.state('setup cols tab', () => S.page.locator('.main [role=tab]').filter({ hasText: /^Στήλες$/ }).click(), { close: false });
    await S.state('setup cols panel', () => S.page.locator('.main .hkcols__head').nth(5).click(), { close: false });
    // PC.6c: the tabs «Πίσω σελίδα» and «Μπροστά σελίδα» are lists of parts: the panel of «ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ» (7th row), the front list
    await S.state('setup back tab', () => S.page.locator('.main [role=tab]').filter({ hasText: /^Πίσω σελίδα$/ }).click(), { close: false });
    await S.state('setup back part panel', () => S.page.locator('.main .hkback__row').nth(6).getByRole('button', { name: 'Άλλαξε' }).click(), { close: false });
    await S.state('setup front tab', () => S.page.locator('.main [role=tab]').filter({ hasText: /^Μπροστά σελίδα$/ }).click(), { close: false });
    await S.state('setup rows tab', () => S.page.locator('.main [role=tab]').filter({ hasText: /^Γραμμές$/ }).click(), { close: false });
    await S.dialog('rows dialog (Γραμμές και ονόματα)', () => S.click('Γραμμές και ονόματα'));
    await S.state('back to the day', () => S.click(/Στην ΗΚΑ.* της μέρας/), { close: false });
    // PB.2a: the «Οδηγός ΗΚΑΙ» (menu «Οδηγός ΗΚΑΙ…» / ΗΚΑΛ) and its five steps; an older build has no such entry (recorded as skipped)
    await S.dialog('wizard step 1 (Χαρτί)', () => S.click(/^Οδηγός ΗΚΑ/), { close: false });
    for (const [i, name] of ['Γραμμές και στήλες', 'Κεφαλίδα και υπογραφές', 'Πίσω σελίδα', 'Δοκιμή'].entries()) {
      await S.state(`wizard step ${i + 2} (${name})`, () => S.click('Επόμενο', '.ui-dialog'), { close: i === 3 });
    }
    // PC.6d2: the window «Νέα ΗΚΑΙ» (menu «Νέα ΗΚΑΙ από το μηδέν…») and its five steps; the app's form as the start gives a column to step 2
    await S.dialog('new hk step 1 (Αρχή)', () => S.click(/^Νέα ΗΚΑ/), { close: false });
    await S.state('new hk step 1 (from the app)', () => S.click('Από την ΗΚΑΙ της εφαρμογής', '.ui-dialog'), { close: false });
    for (const [i, name] of ['Στήλες', 'Γραμμές', 'Σύνολα', 'Έλεγχος'].entries()) {
      await S.state(`new hk step ${i + 2} (${name})`, () => S.click('Επόμενο', '.ui-dialog'), { close: i === 3 });
    }
    await statusTab(S, 'Ποινές', { n: 2, flags: { close: false } });
    await segments(S);
    await S.dialog('punishment fix', () => S.click(/Διόρθωση…|^Άλλαξε$/), { close: false });
    await S.dialog('punishment fix: delete step', () => S.click(/Διαγραφή \(μπήκε λάθος\)|Σβήσε \(μπήκε λάθος\)/, '.ui-dialog'));
    await statusTab(S, 'Άδειες', { n: 3 });
    await statusTab(S, 'Αιτήσεις', { n: 4 });
    // PR 2.32: the tab «Κινήσεις» and its three filters (Τώρα / Μελλοντικές / Έληξαν); an older build has no such tab
    if ((await S.page.locator('.main [role=tab]').filter({ hasText: /^Κινήσεις/ }).count()) || (await S.navHas('Κινήσεις'))) {
      await statusTab(S, 'Κινήσεις', { n: '4b', flags: { close: false } });
      await segments(S, 'moves filter');
    }
    if (await S.page.locator('.main [role=tab]').filter({ hasText: /^Ημερήσια Διαταγή/ }).count()) {
      await S.state('tab 5 Ημερήσια Διαταγή', () => S.tab('Ημερήσια Διαταγή'), { close: false });
    } else {
      await S.nav('Ημερήσια Διαταγή'); await S.state('tab 5 Ημερήσια Διαταγή', async () => {}, { close: false });
    }
    await S.dialog('hd preview', () => S.click(/Προεπισκόπηση|Δες το χαρτί/));
  }
};

const weapons = screen('Οπλισμός', async S => {
  await segments(S); await tabs(S);
  // «Κάτοψη»: the drawing, one rack, its ticked bar, and the drawing mode
  await S.page.locator('.main [role=tab]').filter({ hasText: /^Όπλα/ }).first().click();
  const toPlan = S.page.locator('.main .wtools__end .ui-seg button').filter({ hasText: 'Κάτοψη' });
  if (await toPlan.count()) {
    await S.state('plan', () => toPlan.click(), { close: false });
    await S.state('plan: rack', () => S.page.locator('.main .armory__map .armory__back').first().dispatchEvent('click'), { close: false });
    await S.state('plan: ticked', () => S.page.locator('.main .armory__cell--in').first().click(), { close: false });
    await S.state('plan: print', () => S.page.locator('.main .armory__head button').filter({ hasText: 'Εκτύπωση…' }).click());
    await S.state('plan: drawing', async () => {
      await S.page.locator('.main .wtools__more .more__btn').click();
      await S.page.getByRole('menuitem', { name: 'Σχεδίαση του χώρου…' }).click();
    }, { close: false });
    await S.page.locator('.armory-draw .page-head button').filter({ hasText: 'Άκυρο' }).click();
    await S.page.locator('.main .wtools__end .ui-seg button').filter({ hasText: 'Λίστα' }).click();
  }
  // New look, step 2: «Κινήσεις»: «Σήμερα», «Όλες» (day bands) and the dark bar of a ticked move
  await S.page.locator('.main [role=tab]').filter({ hasText: /^Κινήσεις/ }).first().click();
  await segments(S, 'moves view');
  await S.state('moves: ticked', async () => {
    const box = S.page.locator('.wmoves .wtab__row input.ui-check').first();
    if (await box.count()) await box.click();
  }, { close: false });
  // New look, steps 3 and 4: the register and the material: the card of a row, a ticked row, the filter menu
  for (const [tab, filters] of [['Μητρώο όπλων', 'Άλλα φίλτρα'], ['Υλικό', 'Κατάσταση']]) {
    await S.page.locator('.main [role=tab]').filter({ hasText: new RegExp('^' + tab) }).first().click();
    const row = S.page.locator('.reg__table [data-asset-row]').first();
    if (!(await row.count())) continue;
    await S.state(`${tab}: card`, () => row.click(), { close: false });
    await S.state(`${tab}: ticked`, () => row.locator('input.ui-check').click(), { close: false });
    await S.state(`${tab}: filters`, () => S.page.locator('.reg__line button').filter({ hasText: filters }).first().click());
  }
});
// «Οχήματα» (new look): the head with the counts, the list with a band per kind, the card of a vehicle and its menus and windows.
// The register tabs of «Οπλισμός» are walked above. With no vehicle in the seeded data the card states are skipped.
const vehicles = screen('Οχήματα', async S => {
  await S.state('vehicles: περισσότερα (εργαλεία)', () => S.click('Περισσότερα', '.veh .wtools'));
  await S.state('vehicles: εκτύπωση', () => S.click('Εκτύπωση', '.veh .wtools'));
  await S.state('vehicle card', () => S.page.locator('[data-asset-row]').first().click(), { close: false });
  await S.state('vehicle card: περισσότερα', () => S.click('Περισσότερα', '[data-asset-card]'), { close: false });
  await S.closeLayers();
  await S.dialog('vehicle maintenance dialog', async () => { await S.page.locator('[data-asset-row]').first().click(); await S.click('Έγινε συντήρηση…', '[data-asset-card]'); });
  await S.dialog('vehicle edit dialog', async () => { await S.page.locator('[data-asset-row]').first().click(); await S.click('Άλλαξε', '[data-asset-card]'); });
});
const weaponsAsk = {
  name: 'Οπλισμός (όπλο ήδη χρεωμένο)',
  run: async S => {
    await S.nav('Οπλισμός');
    await S.dialog('weapon already assigned', async () => {
      // New look of «Οπλισμός», step 1: a cell is text until it is pressed
      const cell = S.page.locator('.ptable--weapons [data-wopen~="weapon"]').first();
      if (await cell.count()) await cell.click();
      const input = S.page.locator('.ptable--weapons input[aria-label^="Αριθμός όπλου"]').first();
      await input.fill('4810000'); await input.press('Enter');
    });
  }
};

// the columns of «Αναλύσεις» in a new form: a number with its days, and a table of records (a thing). Nothing is saved:
// the walk leaves without saving.
const recordForm = async S => {
  // a toast of an earlier state can lie over the line of steps, so the step is pressed through the page
  const step = i => S.page.locator('.repflow__step').nth(i).dispatchEvent('click', {}, { timeout: 4000 });
  const button = name => S.page.getByRole('button', { name, exact: true }).first().click({ timeout: 4000 });
  const keep = (label, steps) => S.state(label, async () => { await steps(); await S.quiet(); }, { close: false });
  await keep('new form: columns', async () => {
    await S.tab('Τα έντυπά μου');
    await button('+ Νέο έντυπο');
    await S.page.getByRole('button', { name: /^Απλή λίστα/ }).first().click({ timeout: 4000 });
    await S.quiet(); await step(2);
  });
  await keep('new form: add column', () => button('+ Πρόσθεσε στήλη'));
  await keep('new form: column with days', async () => {
    await button('Μέρες παρών');
    await button('‹ Πίσω στις στήλες');
    await S.page.locator('.repcols__row').last().click({ timeout: 4000 });
  });
  await keep('new form: kinds', () => step(0));
  await keep('new form: records chosen', () => S.page.locator('.repkind__thing').first().click({ timeout: 4000 }));
  await keep('new form: which records', () => step(1));
  await keep('new form: record columns', () => step(2));
  await keep('new form: record add column', () => button('+ Πρόσθεσε στήλη'));
  // the form page hides the side menu: «‹ Έντυπα» asks, and the walk leaves without saving
  await S.page.getByRole('button', { name: '‹ Έντυπα' }).first().dispatchEvent('click');
  await S.quiet();
  if (await S.page.locator('.ui-dialog').count()) await button('Κλείσε χωρίς αποθήκευση');
  await S.quiet();
};
const forms = screen('Έντυπα', async S => { await tabs(S); await recordForm(S); });
const notes = screen('Σημειώσεις', segments);

// U11a: «Ρυθμίσεις» has 7 groups (`.settings__nav`) with the sections as tabs (`.settings__tabs`); before, a flat list of
// 13 sections (`.setnav`). The walk keeps the old section labels as state names and reaches each one in both layouts,
// so base and current states pair up and the differences are the moved markup only.
const SETTINGS = ':is(.setnav, .settings__nav)';
const GROUP_OF = new Map([
  ...['Μονάδα και έντυπα', 'Επικεφαλίδες εγγράφων', 'Τίτλος και λογότυπο', 'Θάλαμοι και ουλαμοί', 'ΕΣΣΟ', 'Οθόνες και καρτέλες', 'Σήμερα'].map(l => [l, 'Η μονάδα μου']),
  ['Υπηρεσίες και αργίες', 'Υπηρεσίες'],
  ['Γραμμές και ονόματα ΗΚΑΙ', 'Έξοδοι και ΗΚΑΙ'],
  ['Λίστες', 'Λίστες και κωδικοί'],
  ...['Εισαγωγή Δυναμολογίου', 'Αρχεία Excel', 'Ονόματα αρχείων', 'Πρότυπα εφαρμογής', 'Γράμματα Excel'].map(l => [l, 'Αρχεία Excel']),
  ['Υπογραφές', 'Χαρτιά: υπογραφές και θέσεις'],
  ...['Εμφάνιση', 'Ώρα και ζώνη ώρας', 'Αντίγραφα ασφαλείας', 'Ενημερώσεις'].map(l => [l, 'Αυτό το PC']),
]);
const OLD_SECTIONS = ['Μονάδα και έντυπα', 'Θάλαμοι και ουλαμοί', 'Υπηρεσίες και αργίες', 'Λίστες', 'Εισαγωγή Δυναμολογίου', 'Αρχεία Excel',
  'Πρότυπα εφαρμογής', 'Γράμματα Excel', 'Εμφάνιση', 'Ώρα και ζώνη ώρας', 'ΕΣΣΟ', 'Αντίγραφα ασφαλείας', 'Ενημερώσεις'];
// UX step 0 (4/12): two names changed; the walk also runs on the base, so it accepts the old and the new one
const NEW_NAME = { 'Εισαγωγή Δυναμολογίου': 'Φέρε Δυναμολόγιο από Excel', 'Οθόνες και καρτέλες': 'Λειτουργίες', 'Αυτό το PC': 'Αυτός ο υπολογιστής' };
const either = l => (NEW_NAME[l] ? `(${l}|${NEW_NAME[l]})` : l);
const isGrouped = S => S.page.locator('.settings__nav').count().then(n => n > 0);
const openSection = async (S, section) => {
  if (!(await isGrouped(S))) { await S.click(section, SETTINGS); return; }
  await S.page.locator('.settings__navitem').filter({ hasText: new RegExp(`^${either(GROUP_OF.get(section))}$`) }).click({ timeout: 4000 });
  await S.quiet();
  const tab = S.page.locator('.settings__tabs [role=tab]').filter({ hasText: new RegExp(`^${either(section)}$`) });
  if (await tab.count()) { await tab.click({ timeout: 4000 }); await S.quiet(); }
  if (section === 'Υπηρεσίες και αργίες') await dutyOpen(S, 'Οι υπηρεσίες της μονάδας');
};
// UX v2 step 4: «Υπηρεσίες» opens on a hub of rows; a row opens its page. On the base (no hub) this does nothing.
const dutyOpen = async (S, title) => {
  // PA.6b: inside Υπηρεσίες › Ρύθμιση the step «Ρύθμιση» goes back to the rows (the first step «Υπηρεσίες» opens Θέσεις)
  const back = S.page.locator('.back-line__btn').filter({ hasText: /^(Ρύθμιση|Υπηρεσίες)$/ }).last();
  if (await back.count()) { await back.click(); await S.quiet(); }
  const row = S.page.locator(`.set-row button[aria-label$=": ${title}"]`);
  if (await row.count()) { await row.first().click(); await S.quiet(); }
};
// PA.6b: the setup of the duties is the tabs «Ρύθμιση» and «Σ.Ι. και καταστάσεις» of Υπηρεσίες; on the base build it is
// Ρυθμίσεις › Υπηρεσίες και αργίες. `title` = the row to open inside the tab (the old hub row).
const dutySetupGo = async (S, tab, title) => {
  await S.nav('Υπηρεσίες');
  const t = S.page.locator('.main [role=tab]').filter({ hasText: new RegExp(`^${tab}$`) });
  if (await t.count()) { await t.click({ timeout: 4000 }); await S.quiet(); } else await settingsGo(S, 'Υπηρεσίες και αργίες');
  if (title) await dutyOpen(S, title);
};
const settings = {
  name: 'Ρυθμίσεις',
  run: async S => {
    await S.nav('Ρυθμίσεις'); await S.snap('screen');
    for (const [i, label] of OLD_SECTIONS.entries()) await S.state(`section ${i + 1} ${label}`, () => openSection(S, label), { close: false });
    if (await isGrouped(S)) {
      for (const [i, label] of ['Τίτλος και λογότυπο', 'Γραμμές και ονόματα ΗΚΑΙ', 'Υπογραφές', 'Ονόματα αρχείων', 'Επικεφαλίδες εγγράφων'].entries()) {
        await S.state(`new section ${i + 1} ${label}`, () => openSection(S, label), { close: false });
      }
      // «Σήμερα»: the board with «Πρόσθεσε», then the panel of a widget with tiles, with jobs and with sizes (the base has no tab)
      const todayTab = () => S.page.locator('.settings__tabs [role=tab]').filter({ hasText: /^Σήμερα$/ });
      await openSection(S, 'Σήμερα');
      if (await todayTab().count()) {
        await S.state('today: add', async () => {}, { close: false });
        for (const id of ['do', 'jobs', 'ends']) {
          await S.state(`today: panel ${id}`, async () => {
            await S.page.locator(`[data-widget="${id}"]`).click({ timeout: 4000 });
            await S.quiet();
          }, { close: false });
        }
      }
      // «Λειτουργίες» (before: «Οθόνες και καρτέλες»): the page as it opens, the question of «Στρατιώτες», then
      // «Οπλισμός» closed and everything open again (the base: «Άνοιξε όλες», now the set-up «Όλα»)
      if (await S.page.locator('.settings__navitem').count()) {
        await S.state('screens: section', () => openSection(S, 'Οθόνες και καρτέλες'), { close: false });
        if (await S.page.locator('.scr-set__setups').count()) {
          await S.dialog('screens: close soldiers question', async () => {
            await S.page.getByRole('switch', { name: 'Η οθόνη Στρατιώτες' }).click();
            await S.quiet();
          });
        }
        await S.state('screens: one hidden', async () => {
          await S.page.getByRole('switch', { name: 'Η οθόνη Οπλισμός' }).click();
          await S.quiet();
        }, { close: false });
        await S.click((await S.page.locator('.scr-set__setups').count()) ? 'Όλα' : 'Άνοιξε όλες');
        await S.quiet();
      }
      // «Επικεφαλίδες εγγράφων» (Michael, 13/11): its second tab, the table «Πού μπαίνει»
      await S.state('heads: where tab', async () => {
        await openSection(S, 'Επικεφαλίδες εγγράφων');
        await S.page.getByRole('tab', { name: 'Πού μπαίνει' }).click();
        await S.quiet();
      }, { close: false });
    }
    // PR 2.28 (P-229): «✕» of a source row of «Αρχεία Excel» asks first (the dialog «Αφαίρεση του αρχείου»)
    if (await isGrouped(S)) {
      await openSection(S, 'Αρχεία Excel');
      const unlink = S.page.locator('.srcrow__act button[aria-label^="Αφαίρεση"]').first();
      if (await unlink.count()) await S.dialog('source unlink dialog', async () => { await unlink.click({ timeout: 4000 }); await S.quiet(); });
    }
    // U11c: the overview page («Όλες οι ρυθμίσεις», «Αρχή» after UX v2 step 7) and a group opened by clicking its card (current tree only)
    const homeItem = S.page.locator('.settings__navitem').filter({ hasText: /^(Όλες οι ρυθμίσεις|Αρχή)$/ });
    if (await homeItem.count()) {
      await S.state('home (overview)', async () => { await homeItem.click(); await S.quiet(); }, { close: false });
      await S.state('home: card opened', async () => { await S.page.locator('.settings__card').first().click(); await S.quiet(); }, { close: false });
    }
    // U11b: the search box (only the current tree has it): results with marks, and the «nothing found» line
    const search = S.page.locator('.settings__search');
    if (await search.count()) {
      for (const word of ['υπογραφ', 'κανον', 'στελεχη excel', 'ψψψψ']) {
        await S.state(`search ${word}`, async () => { await search.fill(word); await S.quiet(); }, { close: false });
      }
      await search.fill('');
    }
  }
};
const settingsGo = async (S, section) => { await S.nav('Ρυθμίσεις'); await openSection(S, section); };
const settingsBackups = {
  name: 'Ρυθμίσεις (αντίγραφα)',
  run: async S => {
    await settingsGo(S, 'Αντίγραφα ασφαλείας');
    await S.dialog('restore backup', () => S.page.locator('.main button').filter({ hasText: /^Επαναφορά/ }).first().click());
  }
};
const settingsUpdates = {
  name: 'Ρυθμίσεις (ενημερώσεις)',
  run: async S => { await settingsGo(S, 'Ενημερώσεις'); await S.dialog('rollback to previous version', () => S.click('Επιστροφή στην')); }
};
const settingsFiles = {
  name: 'Ρυθμίσεις (ανάγνωση προσωπικού)',
  run: async S => {
    await settingsGo(S, 'Αρχεία Excel');
    await S.dialog('read roster from Excel', async () => {
      await S.page.locator('.srcrow, li').filter({ hasText: 'Προσωπικό (Δυναμολόγιο)' }).locator('button').filter({ hasText: 'Διάλεξε Excel' }).first().click();
      await S.page.waitForSelector('.ui-dialog');
      await S.click('Αποθήκευση και ανάγνωση', '.ui-dialog');
      await S.page.waitForFunction(() => document.querySelector('.ui-dialog h2')?.textContent.startsWith('Ανάγνωση'));
    });
  }
};
const settingsPending = {
  name: 'Ρυθμίσεις (μη αποθηκευμένα)',
  run: async S => {
    await settingsGo(S, 'Μονάδα και έντυπα');
    await S.page.locator('.main input.ui-input').first().fill('ΔΟΚΙΜΗ');
    await S.state('pending bar', () => S.page.waitForSelector('.pendbar'), { close: false });
    await S.dialog('leave question', () => S.nav('Σήμερα'));
  }
};

// Office levels (PR 1.3). «Ανταλλαγή» is in the menu only when the office has a parent or children: the fake unit of the browser
// mode has three companies, so the screen is reached; a build without it (the base) stops at the check. «Άνοιξε πρόσκληση…» gives the
// fake unit an office above, which adds the card «Προς την Ταξιαρχία» on «Σήμερα» and the row «Στείλε…».
const hasExchange = S => S.navButtons().evaluateAll(els => els.some(e => (e.querySelector('.navbtn__lbl')?.textContent || '') === 'Ανταλλαγή'));
const settingsLevel = {
  name: 'Ρυθμίσεις (επίπεδο γραφείου)',
  run: async S => {
    await settingsGo(S, 'Μονάδα και έντυπα');
    // ΦΕΚ step 6: the card «Κανόνες αδειών στελεχών» and its «Άλλαξε» window (a base build without it skips them)
    const rules = S.page.locator('#st-cadre-leave-rules');
    if (await rules.count()) {
      await rules.scrollIntoViewIfNeeded();
      await S.snap('cadre leave rules card');
      await S.dialog('cadre leave rule', () => rules.getByRole('button', { name: 'Άλλαξε' }).first().click({ timeout: 4000 }));
    }
    if (!(await S.page.locator('.ol').count())) return;
    await S.page.locator('.ol').scrollIntoViewIfNeeded();
    await S.snap('card');
    await S.dialog('make invitation', () => S.click('Φτιάξε πρόσκληση…'));
    // L3.1b: the folded line of ONE desk is in the card shot above; «Πρόσκληση γραφείου…» opens the name + areas dialog
    await S.dialog('desk invitation', () => S.click('Πρόσκληση γραφείου…'));
  }
};
const exchange = {
  name: 'Ανταλλαγή',
  run: async S => {
    await S.nav('Σήμερα');
    await S.page.waitForTimeout(400);
    if (!(await hasExchange(S))) return;
    await S.nav('Ανταλλαγή'); await S.snap('screen');
    await S.dialog('shared folder', () => S.click('Άλλαξε φάκελο…'));
    await settingsGo(S, 'Μονάδα και έντυπα');
    await S.state('open invitation', () => S.click('Άνοιξε πρόσκληση…'), { close: false });
    await S.nav('Σήμερα'); await S.snap('today with the card above');
    await S.nav('Ανταλλαγή'); await S.snap('screen with an office above');
    // «διαφέρει» + «Δες…»: send the common settings first (the browser mock then reports one difference); the base build has neither
    if (await S.page.locator('.main button', { hasText: 'Στείλε κοινές ρυθμίσεις' }).count()) {
      await S.click('Στείλε κοινές ρυθμίσεις');
      await S.click('Στείλε', '.ui-dialog'); await S.click('Κλείσε', '.ui-dialog');
      await S.dialog('common settings difference', async () => { await S.click('Δες…'); });
    }
    // L2.8: «Στείλε…» on the row of a company opens the menu of the answer («Σε USB» / «Σε αρχείο…»)
    await S.state('answer menu of a company', () => S.page.locator('.ex-row .more__btn').first().click({ timeout: 4000 }));
    await S.dialog('send', () => S.click('Στείλε…'));
  }
};

// «Αναλύσεις»: the eight sample views kept as views of the user (the turned one too), the view switch, «Τι σημαίνει», «Ποιοι είναι» and «Περίοδος».
const analyses = {
  name: 'Αναλύσεις',
  run: async S => {
    await S.nav('Αναλύσεις'); await S.page.waitForSelector('.tv__r--today', { timeout: 6000 }).catch(() => {}); await S.snap('month');
    // the corner button: days as columns, and back
    await S.page.locator('.tv__turn').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForSelector('.tv__t--turned', { timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('turned days');
    await S.page.locator('.tv__turn').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForSelector('.tv__r--today', { timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__dock-btns .ui-btn', { hasText: 'Βάλ' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForSelector('.ui-dialog .a2f', { timeout: 4000 }).catch(() => {}); await S.snap('put in a form');
    await S.page.keyboard.press('Escape'); await S.page.waitForTimeout(200);
    await S.page.locator('.tv__headbtn', { hasText: 'Ελεύθεροι' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('heading menu');
    await S.page.locator('.tv__mi', { hasText: 'Αριθμό και ποσοστό' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); await S.snap('a column with its percentage');
    await S.page.keyboard.press('Escape'); await S.page.waitForTimeout(200);
    await S.page.locator('.tv__changed .tv__link').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(400);
    await S.page.locator('.tv__headbtn', { hasText: 'Ελεύθεροι' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300);
    await S.page.locator('.tv__mi', { hasText: 'Μπάρα στα κελιά' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); await S.snap('a bar column');
    await S.page.locator('.tv__changed .ui-btn', { hasText: 'Αποθήκευση ως…' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('save as');
    await S.page.keyboard.press('Escape'); await S.page.waitForTimeout(200);
    await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__switch-foot button').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('new view guide');
    await S.page.keyboard.press('Escape'); await S.page.waitForTimeout(200);
    await S.page.locator('.tv__changed .tv__link').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__headbtn', { hasText: 'Ελεύθεροι' }).click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__mi', { hasText: 'Τι σημαίνει' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('meaning');
    await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__plusbtn').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('plus column');
    await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__r--today .tv__num').first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(500); await S.snap('who');
    await S.page.locator('.tv__pfoot .ui-btn', { hasText: 'Άνοιξε ως πίνακα' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800); await S.snap('the list opened as a table');
    await S.page.locator('.tv__changed .tv__link').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(400);
    // the left panel: each tab, «Ταξινόμηση…» and «Φίλτρα…» of «Περισσότερα»; a column ticked, an own calculation
    const tool = async (key, state) => { await S.page.locator('.tv__tool[data-tool="' + key + '"]').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap(state); };
    const more = async (name, state) => {
      await S.page.locator('.tv__moremenu .more__btn').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.more__item', { hasText: name }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300);
      if (state) await S.snap(state);
    };
    const tab = async (id, state) => { await S.page.locator('#tv-tab-' + id).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); if (state) await S.snap(state); };
    await tool('period', 'period');
    await tool('rows', 'setup, rows'); await tool('cols', 'setup, columns'); await tab('view', 'setup, look');
    await more('Ταξινόμηση', 'setup, sort'); await more('Φίλτρα', 'setup, filters');
    await S.page.locator('.tv__tool[data-tool="cols"]').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__panel .tv__col .tv__tick input:not(:checked)').first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); await S.snap('setup, a column ticked');
    // «Δικός μου υπολογισμός»: the lines on paper, the percentage, then the line of keys
    const own = async (sel, text, state) => { await S.page.locator(sel, { hasText: text }).first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); if (state) await S.snap(state); };
    await own('.tv__panel--setup .ui-btn', 'Δικός μου υπολογισμός', 'own calculation, lines');
    await own('.tv__panel--own .ui-seg button', 'Ποσοστό', 'own calculation, percentage');
    await own('.tv__panel--own .tv__link', 'Πιο σύνθετος τύπος', 'own calculation, formula');
    await S.page.locator('.tv__panel--own .tv__close').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__changed .tv__link').click({ timeout: 4000 }).catch(() => {});
    await more('Φίλτρα');
    await S.page.locator('.tv__panel .tv__link', { hasText: '+ Όρος' }).first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('setup, an empty condition');
    await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
    // PR 5D: tables of other things (the cadre, the weapons), then back to the month
    await S.page.locator('.tv__tool[data-tool="rows"]').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__pick[data-pick="cadre"]').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800); await S.snap('a cadre table');
    await S.page.locator('.tv__pick[data-pick="weapon"]').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800); await S.snap('a weapon table');
    await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('views');
    await S.page.keyboard.press('Escape');
    for (const name of ['Σήμερα ανά θάλαμο', 'Υπηρεσίες του μήνα ανά στρατιώτη', 'Υπηρεσίες του μήνα ανά θάλαμο', 'Απουσίες του μήνα ανά στρατιώτη', 'Οι επόμενες 14 μέρες', 'Κενά στοιχεία']) {
      await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.tv__item', { hasText: name }).click({ timeout: 4000 }).catch(() => {});
      await S.page.waitForTimeout(800); await S.snap('view, ' + name);
    }
    // time: a table of weeks and the soldiers with months as columns
    const time = async (name, step, state) => {
      await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.tv__item', { hasText: name }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800);
      await S.page.locator('.tv__tool[data-tool="period"]').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.tv__chip', { hasText: '3 μήνες' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600);
      await S.page.locator('.ui-seg button', { hasText: step }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800); await S.snap(state);
      await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.tv__changed .tv__link').click({ timeout: 4000 }).catch(() => {});
    };
    await time('Ο μήνας μέρα με τη μέρα', 'Ανά εβδομάδα', 'weeks as rows');
    await time('Υπηρεσίες του μήνα ανά στρατιώτη', 'Ανά μήνα', 'months as columns');
    // «Γράφημα»: bars, the types and the columns, «Πόσοι έκαναν» and the line of the days
    const chart = async (name, state, more) => {
      await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
      await S.page.locator('.tv__item', { hasText: name }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800);
      await S.page.locator('.tv__look button', { hasText: 'Γράφημα' }).click({ timeout: 4000 }).catch(() => {});
      await S.page.waitForSelector('.tv__chart .chart__svg', { timeout: 6000 }).catch(() => {});
      if (more) await more().catch(() => {});
      await S.page.waitForTimeout(400); await S.snap(state);
    };
    await chart('Σήμερα ανά θάλαμο', 'chart, bars');
    // the tab «Εμφάνιση»: two types pressed and columns added: «Στήλες» with two, «Σε κομμάτια» with three; the rows list
    const look = async () => {
      await S.page.locator('.tv__tool[data-tool="rows"]').click({ timeout: 4000 });
      await S.page.locator('#tv-tab-view').click({ timeout: 4000 });
    };
    const flip = (name) => S.page.locator('.tv__shows', { hasText: name }).locator('input').click({ timeout: 4000 });
    const type = (id) => S.page.locator('.tv__pick[data-pick="' + id + '"]').click({ timeout: 4000 });
    await chart('Σήμερα ανά θάλαμο', 'chart, columns', async () => { await look(); await flip('Δύναμη'); await type('columns'); });
    await chart('Σήμερα ανά θάλαμο', 'chart, parts', async () => { await look(); await flip('Κωλυόμενοι'); await flip('Απόντες'); await flip('Δύναμη'); await type('stack'); });
    await chart('Σήμερα ανά θάλαμο', 'chart, rows list', async () => { await look(); await S.page.locator('.tv__rows-btn').click({ timeout: 4000 }); });
    await S.page.keyboard.press('Escape');
    await S.page.locator('.tv__close').click({ timeout: 4000 }).catch(() => {});
    await chart('Υπηρεσίες του μήνα ανά στρατιώτη', 'chart, how many');
    await chart('Ο μήνας μέρα με τη μέρα', 'chart, line');
    await S.page.locator('.tv__look .tvdots button').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('how the view opens');
    await S.page.keyboard.press('Escape');
    // rows hidden by hand: the menu of a soldier, the tick boxes, one hidden
    await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__item', { hasText: 'Υπηρεσίες του μήνα ανά στρατιώτη' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800);
    await S.page.locator('tbody tr[data-key]:not(.tv__r--group) .tv__rowbtn').first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('row menu');
    await S.page.locator('.tv__mi', { hasText: 'Διάλεξε γραμμές' }).click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('tbody .tv__tickbox').first().click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('tick boxes');
    await S.page.locator('.tv__picking button', { hasText: 'Κρύψε' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); await S.snap('a row hidden');
    // «Σύγκριση…»: the panel, then two rooms side by side with their difference
    await S.page.locator('.tv__view').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__item', { hasText: 'Υπηρεσίες του μήνα ανά θάλαμο' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(800);
    await S.page.locator('.tv__moremenu .more__btn').click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.more__item', { hasText: 'Σύγκριση' }).click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(300); await S.snap('compare panel');
    for (const i of [0, 1]) await S.page.locator('.tv__cmp-list .tv__tick input').nth(i).click({ timeout: 4000 }).catch(() => {});
    await S.page.locator('.tv__cmp-diff input').click({ timeout: 4000 }).catch(() => {}); await S.page.waitForTimeout(600); await S.snap('two rooms compared');
    // no saved view: the empty page; the views come back for the walks after this one
    await S.page.evaluate(() => window.__benchViews?.(false)); await S.page.waitForTimeout(600); await S.snap('no view');
    await S.page.evaluate(() => window.__benchViews?.(true)); await S.page.waitForTimeout(400);
  }
};

// PA.1: the menu group «Καταστάσεις»: folded and open, and the inner tab «Λίστες» of Ιατρικά, Ποινές, Άδειες (with its second list) and Κινήσεις.
// A build without the group has no such rows: each state is skipped there (the walk records «skipped», not a failure).
const statusLists = {
  name: 'Καταστάσεις › Λίστες (μενού ομάδας)',
  run: async S => {
    await S.nav('Σήμερα');
    if (await S.page.locator('.sidenav').isVisible()) {
      await S.state('group open', async () => { await S.openGroup(); }, { close: false });
      await S.state('group folded', async () => { await S.page.locator('.sidenav .sidenav__group--fold').click(); await S.quiet(); }, { close: false });
      await S.openGroup();
    }
    for (const kind of ['Ιατρικά', 'Ποινές', 'Άδειες', 'Κινήσεις']) {
      await S.state('Λίστες of ' + kind, async () => {
        if (!(await S.navHas(kind))) throw new Error('no menu row ' + kind);
        await S.nav(kind);
        await S.click(/^Λίστες$/, '.main .ui-seg');
      }, { close: false });
    }
    await S.state('Λίστες of Άδειες: Καταστάσεις στελεχών', async () => {
      await S.nav('Άδειες'); await S.click(/^Λίστες$/, '.main .ui-seg');
      await S.page.locator('button[aria-label="Ποια λίστα"]').click();
      await S.page.locator('[role=option]').filter({ hasText: /^Καταστάσεις στελεχών$/ }).first().click(); await S.quiet();
    }, { close: false });
    // ΦΕΚ proposals 6 and 11: «Πόσες μέρες δίνει κάθε διοικητής» under «Είδη ποινής» and the window of one level (a build without it skips the state)
    await S.state('Λίστες of Ποινές: Διοικητής, Άλλαξε', async () => {
      await S.nav('Ποινές'); await S.click(/^Λίστες$/, '.main .ui-seg');
      const btn = S.page.locator('#st-pun-levels button').filter({ hasText: /^Άλλαξε$/ }).first();
      if (!(await btn.count())) throw new Error('no commander table');
      await btn.click(); await S.quiet();
    });
    await S.state('row Λήξεις', async () => { await S.nav('Λήξεις'); }, { close: false });
    await S.nav('Σήμερα');
  }
};

// PA.2: the switch Στρατιώτες / Στελέχη / Όλοι on Ιατρικά, Ποινές, Άδειες and Κινήσεις, with the tiles «Ενεργές τώρα» (the picture of each page, then each
// view, a kind tile pressed, and the line the cadre get on another inner tab). A build without the switch skips each state.
const statusWho = {
  name: 'Καταστάσεις › Στρατιώτες / Στελέχη / Όλοι',
  run: async S => {
    await S.nav('Σήμερα');
    if (await S.page.locator('.sidenav').isVisible()) await S.openGroup();
    for (const kind of ['Ιατρικά', 'Ποινές', 'Άδειες', 'Κινήσεις']) {
      const need = async () => { if (!(await S.navHas(kind))) throw new Error('no menu row ' + kind); await S.nav(kind); if (!(await S.page.locator('.stwho__seg').count())) throw new Error('no switch'); };
      await S.state(kind + ' tiles (soldiers)', need, { close: false });
      for (const view of ['Στελέχη', 'Όλοι']) {
        await S.state(kind + ' view ' + view, async () => { await need(); await S.click(view, '.stwho__seg'); }, { close: false });
      }
      await S.state(kind + ' kind tile pressed', async () => {
        await need(); await S.click('Όλοι', '.stwho__seg');
        const second = S.page.locator('.stwho__tile').nth(1); if (!(await second.count())) throw new Error('only one tile');
        await second.click(); await S.quiet();
      }, { close: false });
      await S.state(kind + ' Στελέχη on another inner tab', async () => {
        await need(); await S.click('Στελέχη', '.stwho__seg');
        const other = S.page.locator('.main .ui-seg button').nth(1); await other.click(); await S.quiet();
      }, { close: false });
    }
    await S.nav('Σήμερα');
  }
};

// PE.1: «Λήξεις». It opens with Ctrl+K from «Σήμερα» (in both builds; PA.1 gave it a menu row too, walked by `statusLists`); then a kind chip, the range, and its two windows.
const ends = {
  name: 'Λήξεις',
  run: async S => {
    await S.nav('Σήμερα');
    await S.page.keyboard.press('Control+k');
    await S.page.keyboard.type('Λήξεις');
    await S.page.waitForTimeout(250);
    await S.page.keyboard.press('Enter');
    await S.page.waitForSelector('.ends', { timeout: 5000 }).catch(() => {});
    await S.snap('screen');
    const chip = S.page.locator('.ends__chips .ui-chip').nth(1);
    if (await chip.count()) { await chip.click().catch(() => {}); await S.snap('kind chip'); }
    const wide = S.page.locator('.ends__ranges button').nth(1);
    if (await wide.count()) { await wide.click().catch(() => {}); await S.snap('30 days'); }
    await S.dialog('days of warning', () => S.click('Μέρες ειδοποίησης…'));
    if (await S.page.locator('.ends__row').count()) await S.dialog('remind me', () => S.click('Θύμισέ μου'));
  }
};

// Office levels PR 1.4: a child office shown read only. The switch is in the top bar only when the office has children (the fake unit has
// three companies); a build without it stops at the check. The switch names the office on every screen of the copy.
const scopeSwitch = S => S.page.locator('.topbar__scope .more__btn');
const childOffice = {
  name: 'Γραφείο λόχου (μόνο για ανάγνωση)',
  run: async S => {
    await S.nav('Σήμερα');
    await S.page.waitForTimeout(300);
    if (!(await scopeSwitch(S).count())) return;
    await S.state('office switch open', () => scopeSwitch(S).click(), { close: false });
    await S.page.locator('.more__menu [role=menuitem]').nth(2).click(); // 0 = «Όλη η Μονάδα», 1 = own office, 2 = first company
    await S.page.waitForTimeout(600);
    await S.snap('today of the copy');
    for (const name of ['Δύναμη', 'Στρατιώτες', 'Στελέχη', 'Καταστάσεις', 'ΗΚΑΙ']) {
      // PA.1: «Καταστάσεις» is the row «Ιατρικά» of the group in the new build
      if (name === 'Καταστάσεις') await navOneOf(S, ['Ιατρικά', 'Καταστάσεις']); else await S.nav(name);
      await S.snap(name + ' of the copy');
    }
    await ownOffice(S.page);
    // PR 1.5: «Όλη η Μονάδα»: the collective «Σήμερα», a list of the joined state (the «Λόχος / Ίλη» column), «Δύναμη» and «ΗΚΑΙ»
    await S.state('office switch open (all)', () => scopeSwitch(S).click(), { close: false });
    await S.page.locator('.more__menu [role=menuitem]').nth(0).click();
    await S.page.waitForSelector('.officetable__table', { timeout: 5000 }).catch(() => {});
    await S.snap('today of all offices');
    await S.nav('Στρατιώτες'); await S.snap('Στρατιώτες of all offices');
    await S.nav('Δύναμη'); await S.snap('Δύναμη of all offices');
    await S.nav('ΗΚΑΙ'); await S.snap('ΗΚΑΙ of all offices');
    await S.nav('Θάλαμοι'); await S.snap('Θάλαμοι of all offices');
    await ownOffice(S.page);
  }
};

// S3 of the «Ρυθμίσεις» move: the service-block dialogs (features/duty-blocks), opened from «Υπηρεσίες» and from
// Ρυθμίσεις › Υπηρεσίες και αργίες › Υπηρεσίες: «Νέα υπηρεσία», «Επεξεργασία», «Νέο έντυπο υπηρεσιών», «Όνομα»
const PHASE_SELECT = 'button[aria-label="Σετ υπηρεσιών"]';
const pickPhase = async (S, label) => {
  await S.page.locator(PHASE_SELECT).first().click();
  await S.page.locator('[role=option]').filter({ hasText: label }).first().click();
  await S.quiet();
};
const fillIn = async (S, selector, value) => { await S.page.locator(selector).fill(value); await S.quiet(); };
// The form has five sections (main #531): «Όπλο» opens with its head; «Όλες ένοπλες» is the first ready button
const openSec = async (S, title) => { await S.page.locator('.ui-dialog .form-sec__btn').filter({ hasText: title }).first().click(); await S.quiet(); };
const newBlockFilled = async S => {
  await fillIn(S, '#nb-n', 'Πύλη'); await fillIn(S, '#nb-c', '3'); await fillIn(S, '#nb-p', '2');
  // UX v2 step 4: «Νέα υπηρεσία» has 4 steps in view; the base has 5 sections
  const step = S.page.locator('.ui-dialog .new-steps__btn').filter({ hasText: 'Όπλο' });
  if (await step.count()) { await step.click(); await S.quiet(); } else await openSec(S, 'Όπλο');
  await S.clickOn('.ui-dialog .mix__chip', 0);
};
// the button of the bar before UX v2 step 2, the row of «Περισσότερα ▾» after it
const NEW_BLOCK = /^(\+ )?Νέα υπηρεσία(…)?$/;
const dutyBlocks = {
  name: 'Υπηρεσίες και Ρυθμίσεις (φόρμες υπηρεσιών)',
  run: async S => {
    await S.nav('Υπηρεσίες');
    await S.dialog('guard: new block', () => S.click(NEW_BLOCK));
    await S.dialog('guard: new block (3 numbers x 2 people, armed)', async () => { await S.click(NEW_BLOCK); await newBlockFilled(S); });
    await S.dialog('guard: new block (30 x 10, over the template boxes)', async () => {
      await S.click(NEW_BLOCK); await fillIn(S, '#nb-n', 'Μεγάλη'); await fillIn(S, '#nb-c', '99'); await fillIn(S, '#nb-p', '99');
    });
    // PC.4a: the optional step «Στο χαρτί» (the order of the ΦΡΟΥΡΑ with the new service marked)
    await S.dialog('guard: new block (place step)', async () => {
      await S.click(NEW_BLOCK); await fillIn(S, '#nb-n', 'Πύλη');
      await S.page.locator('.ui-dialog .new-steps__btn').filter({ hasText: 'Στο χαρτί' }).click(); await S.quiet();
    });
    await S.dialog('guard: new phase', () => pickPhase(S, 'Νέο σετ υπηρεσιών'));
    await S.dialog('guard: new phase (typed)', async () => { await pickPhase(S, 'Νέο σετ υπηρεσιών'); await fillIn(S, '#ph-n', 'ΑΣΚΗΣΗ'); });
    // «Συμπλήρωση μήνα…» (main #427): the choice view; «Δικό μου διάστημα» shows the two date fields
    await S.dialog('guard: month fill', () => S.click(/Συμπλήρωση μήνα…|Συμπλήρωσε τον μήνα…/));
    // PR 2.4: the line «Μόνο από θαλάμους…» of the choice view, and its rooms window
    await S.dialog('guard: month fill (rooms)', async () => { await S.click(/Συμπλήρωση μήνα…|Συμπλήρωσε τον μήνα…/); await S.click('Μόνο από θαλάμους…'); });
    await S.dialog('guard: month fill (own range)', async () => { await S.click(/Συμπλήρωση μήνα…|Συμπλήρωσε τον μήνα…/); await S.clickOn('.ui-dialog .month-fill__opt', 2); });
    // improvements 13, 14: the windows of the wishes
    await S.dialog('guard: wishes', () => S.click(/^Επιθυμίες…/));
    await S.dialog('guard: not together', () => S.click(/^Όχι μαζί…/));
    // PB.3a: «Οδηγός υπηρεσιών…» (full window): stage 1 «Σετ» (new set typed), stage 2 «Υπηρεσίες» with one service, stage 3 «Έντυπο και έλεγχος»
    const WIZ = /Οδηγός υπηρεσιών…/;
    await S.dialog('guard: services wizard (Σετ)', () => S.click(WIZ));
    await S.dialog('guard: services wizard (new set typed)', async () => { await S.click(WIZ); await S.click('Νέο σετ υπηρεσιών', '.ui-dialog'); await fillIn(S, '#sw-name', 'ΑΣΚΗΣΗ'); });
    await S.dialog('guard: services wizard (service step 1)', async () => { await S.click(WIZ); await S.click('Επόμενο: η πρώτη υπηρεσία'); await fillIn(S, '#sw-n', 'Πύλη'); });
    await S.dialog('guard: services wizard (service last step)', async () => {
      await S.click(WIZ); await S.click('Επόμενο: η πρώτη υπηρεσία'); await fillIn(S, '#sw-n', 'Πύλη');
      for (let i = 0; i < 3; i++) await S.click('Επόμενο ›', '.ui-dialog');
    });
    await S.dialog('guard: services wizard (check)', async () => {
      await S.click(WIZ); await S.click('Επόμενο: η πρώτη υπηρεσία'); await fillIn(S, '#sw-n', 'Πύλη');
      for (let i = 0; i < 3; i++) await S.click('Επόμενο ›', '.ui-dialog');
      await S.click('Τελείωσα', '.ui-dialog');
    });
    await dutySetupGo(S, 'Ρύθμιση', 'Οι υπηρεσίες της μονάδας');
    await S.snap('settings: services');
    await S.dialog('settings: new block', () => S.click('+ Νέα υπηρεσία στη ΦΡΟΥΡΑ'));
    await S.dialog('settings: new block (3 numbers x 2 people, armed)', async () => { await S.click('+ Νέα υπηρεσία στη ΦΡΟΥΡΑ'); await newBlockFilled(S); });
    // the button of the Λ/Υ row is hidden, so the walk starts at the second «Επεξεργασία»
    for (const nth of [1, 2, 3]) {
      await S.dialog(`settings: edit block ${nth + 1}`, () => S.page.locator('.main button').filter({ hasText: /^(Επεξεργασία|Άλλαξε)$/ }).nth(nth).click());
    }
    for (const title of ['Ώρες', 'Όπλο', 'Πότε ισχύει', 'ΗΚΑΙ και κωδικοί']) {
      await S.dialog(`settings: edit block 2 (${title})`, async () => {
        await S.page.locator('.main button').filter({ hasText: /^(Επεξεργασία|Άλλαξε)$/ }).nth(1).click();
        await S.page.waitForSelector('.ui-dialog'); await openSec(S, title);
      });
    }
    // the «⋯» menu of a service row (main #531): Πιο πάνω, Πιο κάτω, Νέα έκδοση από…, Διαγραφή…
    await S.state('settings: service row menu', () => S.clickOn('.main .svc-row .op__menu button', 2), { close: false });
    await S.page.keyboard.press('Escape'); await S.quiet();
    await S.dialog('settings: edit block 2 (typed)', async () => {
      await S.page.locator('.main button').filter({ hasText: /^(Επεξεργασία|Άλλαξε)$/ }).nth(1).click();
      await fillIn(S, '#eb-n', 'Άλλο όνομα'); await fillIn(S, '#eb-c', '2');
    });
    // the forms are tabs here (main #531): «+ Νέο έντυπο…» opens the dialog
    await S.dialog('settings: new phase', () => S.click('+ Νέο σετ υπηρεσιών…'));
    await S.state('settings: own phase added', async () => {
      await S.click('+ Νέο σετ υπηρεσιών…'); await fillIn(S, '#ph-n', 'ΑΣΚΗΣΗ');
      await S.click('Προσθήκη', '.ui-dialog'); await S.quiet();
    }, { close: false });
    await S.dialog('settings: rename phase', () => S.click('Μετονομασία…'));
    await S.dialog('settings: rename phase (empty)', async () => { await S.click('Μετονομασία…'); await fillIn(S, '#ph-n', ''); });
  }
};

// S2 of the «Ρυθμίσεις» move: the «Αρχεία Excel» dialogs and the ΕΣΣΟ cards, wizard and restore question
const settingsSourcesEsso = {
  name: 'Ρυθμίσεις (αρχεία Excel, ΕΣΣΟ)',
  run: async S => {
    await settingsGo(S, 'Αρχεία Excel');
    await S.snap('files');
    // PR 2.13: «Κελιά…» and «Φύλλα…» are rows of the «Περισσότερα ▾» of a form row («Χάρτης…» is the main button)
    const viaMore = async label => {
      for (const m of await S.page.locator('.srcrow .more__btn').all()) {
        await m.click();
        const item = S.page.locator('[role=menuitem]').filter({ hasText: label }).first();
        if (await item.count()) return item.click();
        await S.page.keyboard.press('Escape');
      }
    };
    for (const label of ['Κελιά…', 'Φύλλα…']) await S.dialog(`files: ${label}`, () => viaMore(label));
    await S.dialog('files: Εισαγωγή νέου Excel…', () => S.click('Εισαγωγή νέου Excel…'));
    await settingsGo(S, 'ΕΣΣΟ');
    await S.snap('esso');
    // PB.4b: a unit with rooms has a sixth step «Θάλαμοι» after «Ποιοι μένουν;»; the bench state has rooms, but the walk reads the count
    let six = false;
    await S.dialog('esso: new ΕΣΣΟ wizard', async () => {
      await S.click('Νέα ΕΣΣΟ…');
      await S.page.waitForSelector('.essowiz__steps li');
      six = (await S.page.locator('.essowiz__steps li').count()) === 6;
    });
    // PB.4a/4b: the wizard is a whole window: ΕΣΣΟ, Στρατιώτες, Ποιοι μένουν;, (Θάλαμοι), Αρχείο τωρινής, Έλεγχος.
    // `fast` walks the fast table «Γράψε τους γρήγορα» with two typed men, so «Θάλαμοι» has men to show
    const wizardAt = (n, fast) => async () => {
      await S.click('Νέα ΕΣΣΟ…');
      for (let i = 1; i < Number(n); i++) {
        await S.click('Συνέχεια');
        if (i === 1 && fast) {
          await S.click('Γράψε τους γρήγορα');
          for (const [r, last, first] of [[1, 'ΠΑΠΑΣ', 'ΝΙΚΟΣ'], [2, 'ΔΕΛΗΣ', 'ΠΕΤΡΟΣ']]) {
            await S.page.locator(`[aria-label="ΕΠΩΝΥΜΟ, γραμμή ${r}"]`).fill(last);
            await S.page.locator(`[aria-label="ΟΝΟΜΑ, γραμμή ${r}"]`).fill(first);
          }
        }
      }
    };
    await S.dialog('esso: new ΕΣΣΟ wizard, fast table', wizardAt(2, true));
    const steps = six
      ? [['2', 'soldiers'], ['3', 'who stays'], ['4', 'rooms'], ['5', 'archive'], ['6', 'check']]
      : [['2', 'soldiers'], ['3', 'who stays'], ['4', 'archive'], ['5', 'check']];
    for (const [n, name] of steps) await S.dialog(`esso: new ΕΣΣΟ wizard, ${name}`, wizardAt(n, name === 'rooms'));
    await S.dialog('esso: restore question', () => S.click('Επαναφορά'));
  }
};

// S1 of the «Ρυθμίσεις» move: the Λίστες (some lists), Θάλαμοι, Σ.Ι. and Καταστάσεις tables and Τίτλος cards
const settingsCards = {
  name: 'Ρυθμίσεις (λίστες, θάλαμοι, πίνακες)',
  run: async S => {
    await settingsGo(S, 'Λίστες');
    for (const list of ['Ιατρικά', 'Είδη ποινής', 'Είδη άδειας', 'Καταστάσεις στελεχών', 'Λόγοι εξόδου όπλου']) {
      // PA.1: five of these lists are the tab «Λίστες» of Καταστάσεις now (walked by `statusLists`); a build without them here skips the state
      await S.state(`list ${list}`, async () => {
        await S.page.locator('button[aria-label="Ποια λίστα"]').click();
        const option = S.page.locator('[role=option]').filter({ hasText: new RegExp(`^${list}$`) }).first();
        if (!(await option.count())) { await S.page.keyboard.press('Escape'); throw new Error('list moved to Καταστάσεις'); }
        await option.click();
      }, { close: false });
    }
    await settingsGo(S, 'Θάλαμοι και ουλαμοί');
    await S.snap('rooms');
    // PA.6b: the section of Ρυθμίσεις is the moved line; the parts are walked in Υπηρεσίες (on the base: in Ρυθμίσεις)
    await settingsGo(S, 'Υπηρεσίες και αργίες');
    await S.snap('settings: duty moved line');
    await S.state('duty tab Σ.Ι. και καταστάσεις', () => dutySetupGo(S, 'Σ\\.Ι\\. και καταστάσεις', 'Ποιος μπαίνει πού: Σ.Ι.'), { close: false });
    const pivot = (nth) => S.page.locator('.main button').filter({ hasText: /^Πίνακας$/ }).nth(nth).click({ timeout: 4000 }).then(() => S.quiet());
    const change = (nth) => S.page.locator('.main button').filter({ hasText: /^Άλλαξε$/ }).nth(nth).click({ timeout: 4000 }).then(() => S.quiet());
    await S.state('duty Σ.Ι. grid', async () => { await dutySetupGo(S, 'Σ\\.Ι\\. και καταστάσεις', 'Ποιος μπαίνει πού: Σ.Ι.'); await pivot(0); }, { close: false });
    await S.state('duty Σ.Ι. choices', async () => { await dutySetupGo(S, 'Σ\\.Ι\\. και καταστάσεις', 'Ποιος μπαίνει πού: Σ.Ι.'); await change(0); });
    await S.state('duty Καταστάσεις grid', async () => { await dutySetupGo(S, 'Σ\\.Ι\\. και καταστάσεις', 'Ποιος μπαίνει πού: ιατρικά και ποινές'); await pivot(1); }, { close: false });
    await S.state('duty Καταστάσεις choices', async () => { await dutySetupGo(S, 'Σ\\.Ι\\. και καταστάσεις', 'Ποιος μπαίνει πού: ιατρικά και ποινές'); await change(1); });
    await S.state('duty tab Ρύθμιση: rows', () => dutySetupGo(S, 'Ρύθμιση'), { close: false });
    await S.state('duty page Αργίες', () => dutySetupGo(S, 'Ρύθμιση', 'Αργίες'), { close: false });
    // the rules and the hours are pages of the tab (before: dialogs); the same body, the three tabs of the dialog inside
    await S.state('duty page Κανόνες υπηρεσιών', () => dutySetupGo(S, 'Ρύθμιση', 'Κανόνες υπηρεσιών'), { close: false });
    await S.state('duty page Κανόνες υπηρεσιών: Πώς διαλέγει η εφαρμογή', async () => { await dutySetupGo(S, 'Ρύθμιση', 'Κανόνες υπηρεσιών'); await S.click(/^Πώς διαλέγει η εφαρμογή$/); }, { close: false });
    await S.state('duty page Ώρες', async () => { await dutySetupGo(S, 'Ρύθμιση', 'Ώρες'); await S.click(/^Ώρες/, '.main .ui-seg'); }, { close: false });
    await S.state('duty page Υπηρεσίες στελεχών', async () => { await dutySetupGo(S, 'Ρύθμιση', 'Υπηρεσίες στελεχών'); }, { close: false });
    // UX v2 step 4 left-over: a cadre service is a row; «Άλλαξε» opens its form (base: the form is always open)
    await S.state('duty page Υπηρεσίες στελεχών: Άλλαξε', async () => { await dutySetupGo(S, 'Ρύθμιση', 'Υπηρεσίες στελεχών'); const sum = S.page.locator('.cdset__sum').first(); if (await sum.count()) { await sum.click({ timeout: 4000 }); await S.quiet(); } }, { close: false });
    // the logo choice moved from «Εμφάνιση» to its own section «Τίτλος και λογότυπο» (U11a)
    await settingsGo(S, (await isGrouped(S)) ? 'Τίτλος και λογότυπο' : 'Εμφάνιση');
    await S.state('brand: a logo choice', () => S.page.locator('.main .ui-chip').nth(1).click(), { close: false });
  }
};

// U9: the seeded browser state has an empty log; a saved outs plan gives it one entry, and undoing it gives the «Αναιρέθηκε» row
const history = {
  name: 'Ιστορικό',
  run: async S => {
    await S.nav('Σήμερα'); await S.state('history', () => S.top('Ιστορικό ενεργειών'), { close: false });
    await S.nav('Εξοδούχοι'); await S.click('Όλοι όσοι μπορούν'); await S.click('Αποθήκευση'); await S.click('Αποθήκευση', '.ui-dialog');
    await S.state('history (with entries)', () => S.top('Ιστορικό ενεργειών'), { close: false });
    await S.state('history (undone)', () => S.click('Αναίρεση', '.history__table, .log'), { close: false });
  }
};
// «Βοήθεια»: the front page, an area, a job, a topic of «Τι σημαίνει», a search and the steps card over the screen the
// job opens (an older build has only the topics of the guide, its button has the old name)
const guide = {
  name: 'Οδηγός',
  run: async (S) => {
    await S.nav('Σήμερα');
    const open = () => S.page.locator('[aria-label^="Βοήθεια"], [aria-label^="Οδηγός χρήσης"]').first().click();
    await S.state('guide', open, { close: false });
    await S.state('help front', () => S.page.locator('.guidenav button').first().click(), { close: false });
    await S.state('help area', () => S.click('Υπηρεσίες', '.guidenav'), { close: false });
    await S.state('help topic', () => S.page.locator('.guide__group').last().locator('.guide__link').first().click(), {
      close: false,
    });
    await S.state('help search', () => S.page.locator('.guide__search').fill('άδεια'), { close: false });
    await S.page.locator('.guide__search').fill('').catch(() => {});
    await S.state('help job', () => S.click('Υπηρεσίες', '.guidenav').then(() => S.page.locator('.guide__group .guide__link').first().click()), { close: false });
    await S.state('help steps card', () => S.click(/^Άνοιξε:/, '.guide__go'), { close: false });
    await S.page.locator('.helpcard button').filter({ hasText: 'Κλείσε' }).click({ timeout: 2000 }).catch(() => {});
  },
};

// hidden screen: only Ctrl+Shift+D or the search box opens it; waits for main's first diag() answer
const diag = {
  name: 'Διάγνωση',
  run: async S => {
    await S.nav('Σήμερα');
    const open = async () => {
      await S.page.keyboard.press('Control+Shift+D');
      await S.page.waitForSelector('.main .kv');
    };
    await S.state('diag', open, { close: false });
  }
};

const more = {
  name: 'Άλλα (phone)', phoneOnly: true,
  run: async S => { await S.dialog('more sheet (Άλλα)', () => S.page.locator('.bottomnav button').filter({ hasText: 'Άλλα' }).click(), { sheet: true }); }
};

// «Σήμερα»: the day-forms dialog and a person opened from the away list
const today = screen('Σήμερα', async S => {
  await S.dialog('day forms dialog (Έντυπα ημέρας)', () => S.click(/Έντυπα ημέρας|Τα χαρτιά της μέρας/));
  await S.dialog('person sheet from a name', () => S.page.locator('.main button.linkish').first().click(), { sheet: true });
  await S.closeLayers();
  // PR 2.9: the new layout. The menu next to «Κάνε κάτι τώρα» (always has «Αντίγραφο σε USB»), the folded «Έγιναν N ▾»
  // (only when a job is done) and a box of «Ο Λόχος τώρα», which opens a list of Δύναμη.
  await S.state('menu of «Κάνε κάτι τώρα» (Αντίγραφο σε USB)', async () => { await S.page.locator('.today__hdrow .more__btn').click(); });
  await S.closeLayers();
  if (await S.page.locator('.tasks__fold summary').count())
    await S.state('done jobs open (Έγιναν N ▾)', async () => { await S.page.locator('.tasks__fold summary').first().click(); });
  await S.state('box Κωλυόμενοι opens its list', async () => { await S.page.locator('button.lochos__box--kol').click(); await S.quiet(); }, { close: false });
  await S.nav('Σήμερα');
  // «Από τις Αναλύσεις»: the window, two cards (a table and a chart), the menu of a card; a build without it skips these
  const addBtn = () => S.page.locator('.tvt__top button');
  const line = (name) => S.page.locator('.tvt__line', { hasText: name });
  await S.state('views window of «Σήμερα»', async () => {
    await addBtn().click({ timeout: 4000 });
    await line('Σήμερα ανά θάλαμο').locator('input').check({ timeout: 4000 });
    await line('Ο μήνας μέρα με τη μέρα').locator('input').check({ timeout: 4000 });
    await line('Ο μήνας μέρα με τη μέρα').locator('button', { hasText: 'Γράφημα' }).click({ timeout: 4000 });
  }, { close: false });
  await S.state('«Σήμερα» with two cards', async () => {
    await S.page.locator('.ui-dialog button', { hasText: 'Αποθήκευση' }).click({ timeout: 4000 });
    await S.page.waitForSelector('.tvt__card .chart__svg', { timeout: 6000 }); await S.quiet();
  }, { close: false });
  await S.state('menu of a card', async () => { await S.page.locator('.tvt__card .tvdots button').first().click({ timeout: 4000 }); }, { close: false });
  await S.closeLayers();
  for (let i = 0; i < 2; i++) {
    await S.page.locator('.tvt__card .tvdots button').first().click({ timeout: 2000 }).catch(() => {});
    await S.page.locator('.tvt__card [role^="menuitem"]', { hasText: 'Βγάλ' }).click({ timeout: 2000 }).catch(() => {});
  }
  await S.nav('Σήμερα');
}, { phone: true });

// «Θάλαμοι»: the cards, one room (nothing pressed, then a bed), the drawing mode and its two windows (the base build has no such screen)
const rooms = screen('Θάλαμοι', async S => {
  const card = S.page.locator('.main .roomcard__open').first();
  if (!(await card.count())) return;
  // a state does not reset the page: leave the room of the state before (and its «Απόψε» and drawing mode), then open it again
  const press = async (sel, hasText) => { const b = S.page.locator(sel, hasText && { hasText }).first(); if (await b.count()) { await b.evaluate(e => e.click()); await S.quiet(); } };
  // why evaluate: a toast of the state before lies over the buttons at the top left
  const toCards = async () => {
    await press('.main .page-head button', /^Άκυρο$/);
    await press('.main .rooms__night button', /^Ποιος μένει$/);
    await press('.main .rooms__back');
    await press('.main .page-head [role=tab][aria-selected=false]', 'Σχέδιο');
  };
  const open = async () => { await toCards(); await card.evaluate(e => e.click()); await S.quiet(); };
  await S.state('room', open);
  const place = async sel => { await open(); await S.page.locator(sel).first().click({ timeout: 4000 }); await S.quiet(); };
  await S.state('room: a man chosen', () => place('.main .rooms__sheet .rp__place:has(.rp__bed--take)'));
  await S.state('room: a free bed chosen', () => place('.main .rooms__sheet .rp__place:has(.rp__bed--free)'));
  await S.dialog('room: spread dialog', async () => { await open(); await S.click('Μοίρασε όσους λείπουν', '.main'); });
  await S.closeLayers();
  const draw = async () => { await open(); await S.click(/^Σχεδίαση$/, '.main .page-head'); await S.quiet(); };
  await S.state('room: Σχεδίαση', draw);
  await S.dialog('room: ready layouts dialog', async () => { await draw(); await S.click('Έτοιμη διάταξη', '.main'); });
  await S.closeLayers();
  await S.dialog('room: copy dialog', async () => { await draw(); await S.click('Περισσότερα', '.main .page-head'); await S.click('Αντιγραφή σε άλλους', '.main'); });
  await S.closeLayers();
  await S.state('room: Απόψε', async () => { await open(); await S.click(/^Απόψε$/, '.main .rooms__night'); await S.quiet(); });
  await S.state('room: Απόψε, a man chosen', async () => { await open(); await S.click(/^Απόψε$/, '.main .rooms__night'); await S.page.locator('.main .rooms__sheet .rp__place:has(.rp__bed--leave, .rp__bed--in, .rp__bed--duty)').first().click({ timeout: 4000 }); await S.quiet(); });
  await S.state('tab: Πίνακας', async () => { await toCards(); await press('.main .page-head [role=tab]', 'Πίνακας'); });
  await S.state('tab: Χωρίς κρεβάτι', async () => { await toCards(); await press('.main .page-head [role=tab]', 'Χωρίς κρεβάτι'); });
  await S.dialog('rooms: print window', async () => { await toCards(); await S.click('Εκτύπωση…', '.main'); });
  await S.closeLayers();
  await S.dialog('rooms: print window, labels', async () => { await toCards(); await S.click('Εκτύπωση…', '.main'); await S.click('Καρτελάκια', '.ui-dialog'); });
  await S.closeLayers();
  const cadre = S.page.locator('.main .page-head .ui-seg button', { hasText: 'Στελέχη' });
  if (!(await cadre.count())) return;
  const cut = async () => { await toCards(); await cadre.click({ timeout: 4000 }); await S.quiet(); };
  await S.state('switch: Στελέχη', cut);
  await S.dialog('cadre: new room dialog', async () => { await cut(); await S.click('Νέος θάλαμος στελεχών', '.main'); });
  await S.closeLayers();
  await S.state('cadre: room', async () => { await cut(); await open(); });
  await S.state('cadre: Σχεδίαση', async () => { await cut(); await draw(); });
}, { phone: true });

// «Υπηρεσίες › Στρατόπεδο»: `?camp` in the address = the browser fake starts with a locked sample drawing (the code is
// 123456). The base build of an older main has no such tab, so the group then stops.
const guardCamp = {
  name: 'Υπηρεσίες (στρατόπεδο)',
  run: async S => {
    await S.page.goto(S.url + '?camp');
    await S.page.waitForSelector('.main h1');
    await ownOffice(S.page);
    await S.nav('Υπηρεσίες');
    if (!(await S.page.locator('.main [role=tab]').filter({ hasText: /^Στρατόπεδο/ }).count())) return;
    await S.tab('Στρατόπεδο');
    await S.snap('camp: locked');
    await S.dialog('camp: forgotten code dialog', () => S.click('Ξέχασα τον κωδικό…'));
    await S.closeLayers();
    await S.page.locator('.camp__code input').fill('123456');
    await S.click('Άνοιξε');
    await S.snap('camp: sketch');
    const more = async row => {
      await S.page.locator('.camp .more__btn').click();
      await S.page.locator('.more__menu [role=menuitem]').filter({ hasText: row }).click();
    };
    await S.dialog('camp: change code dialog', () => more('Άλλαξε κωδικό…'));
    await S.closeLayers();
    await S.dialog('camp: open from file dialog', () => more('Άνοιξε από αρχείο…'));
    await S.closeLayers();
    await S.dialog('camp: delete dialog', () => more('Διαγραφή του σχεδίου…'));
    await S.closeLayers();
    await S.click(/^Σχεδίαση$/);
    await S.snap('camp: drawing');
    await S.state('camp: drawing, a new place', () => S.clickOn('.planed__piece:has-text("Θέση υπηρεσίας")'), { close: false });
    await S.dialog('camp: seats dialog', async () => {
      await S.page.locator('.campdraw__svc input').first().check();
      await S.click('Μόνο κάποιες θέσεις');
    });
    await S.closeLayers();
    await S.click('Άκυρο', '.main .page-head');
    const drop = S.page.locator('.ui-dialog button').filter({ hasText: 'Χωρίς αποθήκευση' });
    if (await drop.count()) await drop.first().click();
    await S.quiet();
    // the first window: only with no file, so the sample is thrown away (this page is closed after the group)
    await S.click('Κλείδωσε');
    await S.click('Ξέχασα τον κωδικό…');
    await S.click('Ξεκίνα από την αρχή', '.ui-dialog');
    await S.snap('camp: no drawing');
    await S.dialog('camp: first dialog', () => S.click('Σχεδίασέ το…'));
  },
};

export const GROUPS = [
  today, people, cadre, rooms, guard, guardClear, guardWho, guardCamp, guardExport, outs, outsSave, outsMore, medical, strength,
  hkai, weapons, vehicles, weaponsAsk, forms, notes, settings, settingsBackups, settingsUpdates, settingsFiles, settingsPending, settingsLevel, exchange, analyses, statusLists, statusWho, ends, childOffice, settingsCards, settingsSourcesEsso, dutyBlocks, history, guide,
  diag, more
];
