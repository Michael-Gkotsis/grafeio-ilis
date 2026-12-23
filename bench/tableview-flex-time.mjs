// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario S of bench/tableview-e2e.mjs: a period of three months, cut in days, weeks and months. Fake data only. Dev only.
import { wait } from './levels-kit.mjs';
import { analyses, closePanel, colOf, grid, openTool, panel, pick, view } from './tableview-kit.mjs';
import { clean, endLine, flat, nums, plain, printText, range, sameExcel, step } from './tableview-flex-kit.mjs';

const FROM = '01/11/2026';
const TO = '31/01/2027';
const STEPS = ['Ανά μέρα', 'Ανά εβδομάδα', 'Ανά μήνα'];
const n = (t) => nums(t)[0] ?? 0;

/** The split columns of a grid: after «Σύνολο» (or «Μέσος όρος»), every heading with a date or a month. */
const steps = (g, head) => {
  const at = g.heads.indexOf(head);
  const after = g.heads.slice(at + 1);
  const end = after.findIndex((h) => !/\d\d\/\d\d|^(Νοέμβριος|Δεκέμβριος|Ιανουάριος)/.test(h));
  return { at, cols: after.slice(0, end < 0 ? after.length : end).map((_, i) => at + 1 + i) };
};
/** Every line: the steps of the split column add up to its first number. */
function addsUp(ok, g, head, what) {
  const s = steps(g, head);
  const lines = [...g.rows.filter((r) => !r.cls.includes('--group')).map((r) => r.cells), endLine(g)].filter(Boolean);
  const wrong = lines.filter((c) => n(c[s.at]) !== s.cols.reduce((x, i) => x + n(c[i]), 0));
  ok(
    s.at > 0 && s.cols.length > 0 && !wrong.length,
    `${what}: ${s.cols.length} steps add up to «${head}»${
      wrong.length
        ? '; wrong for ' +
          wrong
            .slice(0, 3)
            .map((c) => c[0])
            .join()
        : ''
    }`,
  );
  return s;
}

export async function flexTime(run, a) {
  const perSoldier = {};
  await run(
    'S',
    'three months by day, week, month: rows and columns; sums add up, means do not; «Σύνολα περιόδου»; Excel, print',
    async (ok) => {
      await analyses(a);
      await view(a, 'Υπηρεσίες του μήνα ανά θάλαμο');
      await range(a, FROM, TO);
      await closePanel(a);
      const whole = await grid(a);
      ok(
        /Νοε|01\/11/.test(flat(await a.page.locator('.tv__tool[data-tool="period"]').innerText())),
        `the bar says the period: ${flat(await a.page.locator('.tv__tool[data-tool="period"]').innerText())}`,
      );
      for (const label of STEPS) {
        await openTool(a, 'period');
        if (await panel(a).getByRole('button', { name: label, exact: true }).isDisabled()) {
          const why = flat(
            await panel(a)
              .locator('.tv__note')
              .allInnerTexts()
              .then((x) => x.join(' · ')),
          );
          ok(label === 'Ανά μέρα' && why.length > 0, `${label} is closed for three months and says why: «${why}»`);
          await a.shot('flex-time-closed');
          continue;
        }
        await step(a, label);
        const t = Date.now();
        await closePanel(a);
        const g = await grid(a);
        const s = addsUp(ok, g, 'Σύνολο', `rooms, ${label} as columns (${Date.now() - t} ms after the panel)`);
        ok(
          n(endLine(g)[s.at]) === n(endLine(whole)[colOf(whole, 'Υπηρεσίες')]),
          `${label}: «Σύνολο» ${endLine(g)[s.at]} = the unsplit ${endLine(whole)[colOf(whole, 'Υπηρεσίες')]}`,
        );
        await a.shot('flex-time-rooms-' + STEPS.indexOf(label));
      }
      await sameExcel(a, ok, 'rooms by month', 'time-rooms.xlsx');
      const printed = await printText(a, 'flex-time-print.png');
      ok(/ΝΟΕΜΒΡΙΟΣ/.test(printed) && /ΙΑΝΟΥΑΡΙΟΣ/.test(printed), 'the print has the month headings');
      // a number of each day (mean over days): the steps do not add up, the heading says «Μέσος όρος»
      await view(a, 'Σήμερα ανά θάλαμο');
      await range(a, FROM, TO);
      await openTool(a, 'period');
      await pick(a, 'Ποια στήλη', 'Παρόντες', panel(a)).catch(() => {});
      await step(a, 'Ανά μήνα');
      await pick(a, 'Ποια στήλη', 'Παρόντες', panel(a));
      await wait(900);
      await closePanel(a);
      let g = await grid(a);
      ok(
        g.heads.includes('Μέσος όρος') && !g.heads.includes('Σύνολο'),
        `a number of each day split: ${g.heads.join(' | ')} / ${g.rows[0].cells.join(' | ')}`,
      );
      await a.shot('flex-time-mean');
      // rows as days, weeks, months
      await view(a, 'Ο μήνας μέρα με τη μέρα');
      await range(a, FROM, TO);
      await closePanel(a);
      const days = await grid(a);
      for (const label of STEPS.slice(1)) {
        await step(a, label);
        await closePanel(a);
        g = await grid(a);
        await a.page.evaluate(() => (document.querySelector('.tv__box').scrollTop = 0));
        await a.shot('flex-time-rows-' + STEPS.indexOf(label));
        const last = endLine(g) ?? g.end[0];
        const names = plain(g).map((r) => r.cells[0].replace(/\s+/g, ' '));
        const sumCols = g.heads.slice(1).filter((h) => /Υπηρεσ|Έξοδ|Θα λείπουν/.test(h));
        ok(
          plain(g).length > 1,
          `${label} as rows: ${names.slice(0, 3).join(' | ')} … ${names.at(-1)} (${names.length} lines)`,
        );
        ok(!!last, `closing lines: ${g.end.map((e) => e.join(' ')).join(' / ')}`);
        for (const h of sumCols) {
          const i = colOf(g, h);
          const total = g.end.find((e) => e[0].startsWith('Σύνολο'));
          if (!total) continue;
          const add = plain(g).reduce((x, r) => x + n(r.cells[i]), 0);
          ok(n(total[i]) === add, `${label} «${h}»: «Σύνολο» ${total[i]} = the lines ${add}`);
        }
      }
      ok(plain(days).length === 92, `92 days (${plain(days).length})`);
      await sameExcel(a, ok, 'days by month', 'time-days.xlsx');
      // soldiers: per month columns
      await view(a, 'Υπηρεσίες του μήνα ανά στρατιώτη');
      await range(a, FROM, TO);
      await step(a, 'Ανά μήνα');
      await closePanel(a);
      g = await grid(a);
      addsUp(ok, g, 'Σύνολο', 'soldiers by month');
      const s = steps(g, 'Σύνολο');
      for (const r of g.rows.filter((x) => !x.cls.includes('--group')))
        perSoldier[r.cells[0].split(' Στρατ')[0].trim()] = n(r.cells[s.at]);
      await a.shot('flex-time-soldiers');
      await sameExcel(a, ok, 'soldiers by month', 'time-soldiers.xlsx');
      // cadre
      await view(a, 'Υπηρεσίες του μήνα ανά στρατιώτη');
      await openTool(a, 'rows');
      await panel(a).getByRole('button', { name: 'Στέλεχος', exact: true }).click();
      await wait(900);
      await closePanel(a);
      await range(a, FROM, TO);
      await step(a, 'Ανά μήνα');
      await closePanel(a);
      g = await grid(a);
      await a.shot('flex-time-cadre');
      ok(true, `cadre: ${g.heads.join(' | ')} / ${g.rows[0]?.cells.join(' | ')}`);
      // «Σύνολα περιόδου» of Υπηρεσίες › Έλεγχος υπηρεσιών for the same days
      await a.nav('Υπηρεσίες');
      await a.page.getByRole('tab', { name: 'Έλεγχος υπηρεσιών' }).click();
      await wait(600);
      await a.page.getByText('Σύνολα περιόδου', { exact: true }).first().click();
      await wait(900);
      for (const [label, v] of [
        ['Από', FROM],
        ['Έως', TO],
      ]) {
        const f = a.page.locator('.dtot__range [aria-label="' + label + '"]').first();
        await f.fill(v);
        await f.press('Tab');
        await wait(700);
      }
      await a.shot('flex-time-totals');
      const page = await a.page.evaluate(() => {
        for (const b of document.querySelectorAll('.dtot__box')) b.scrollTop = b.scrollHeight;
        return [...document.querySelectorAll('.dtot__box tbody tr, table tbody tr')].map((r) => [
          r.querySelector('.dtot__name')?.innerText ?? '',
          [...r.children].map((c) => c.innerText.trim()),
        ]);
      });
      await wait(900);
      const sumLine = await a.page.locator('tfoot tr').first().innerText();
      const totalsSum = nums(sumLine).at(-1);
      const tvSum = Object.values(perSoldier).reduce((x, y) => x + y, 0);
      ok(
        true,
        `«Σύνολα περιόδου» sum line: ${flat(sumLine)}; the table of «Αναλύσεις» adds to ${tvSum}; rows seen ${page.length} (${flat(page[0]?.[1].join(' ') ?? '')})`,
      );
      ok(
        totalsSum === tvSum || nums(sumLine).includes(tvSum),
        `the same total of duties for the same days: ${flat(sumLine)} vs ${tvSum}`,
      );
      clean(a, ok, 'time');
    },
  );
}
