// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Scenario T of bench/tableview-e2e.mjs: every chart type, grey types, columns, rows, own row, picture. Fake data only.
import { execFileSync } from 'child_process';
import path from 'path';
import { TMP, wait } from './levels-kit.mjs';
import { analyses, colOf, grid, view } from './tableview-kit.mjs';
import { clean, excel, flat, ownRow, printText, saveOwn } from './tableview-flex-kit.mjs';

const look = (a, name) =>
  a.page
    .locator('.tv__look button', { hasText: name })
    .click()
    .then(() => wait(900));
const types = (a) =>
  a.page.evaluate(() =>
    [...document.querySelectorAll('.tv__type:not(.tv__rows-btn)')].map((b) => ({
      name: b.innerText.trim(),
      off: b.getAttribute('aria-disabled') === 'true',
      why: b.dataset.tip ?? '',
      on: b.getAttribute('aria-pressed') === 'true',
    })),
  );
/** What the chart draws: the marks and every text of the svg and of its legend. */
const drawn = (a) =>
  a.page.evaluate(() => {
    const c = document.querySelector('.tv__chart');
    const cut = [...c.querySelectorAll('svg text')].filter((t) => {
      const s = t.ownerSVGElement.getBoundingClientRect();
      const r = t.getBoundingClientRect();
      return r.left < s.left - 1 || r.right > s.right + 1;
    });
    return {
      marks: c.querySelectorAll('.chart__mark').length,
      texts: [...c.querySelectorAll('svg text')].map((t) => t.textContent),
      all: c.innerText,
      cut: cut.map((t) => t.textContent),
    };
  });
// a grey button is aria-disabled: Playwright waits on it unless the click is forced
const press = (a, name) =>
  a.page
    .locator('.tv__type', { hasText: name })
    .first()
    .click({ force: true })
    .then(() => wait(700));
async function addChartCol(a, name) {
  await a.page.locator('.tv__col-add').click();
  await wait(400);
  await a.page.locator('.tv__pop-find').fill(name);
  await wait(300);
  const item = a.page
    .locator('.tv__pop-item')
    .filter({ has: a.page.getByText(name, { exact: true }) })
    .first();
  const off = (await item.getAttribute('aria-disabled')) === 'true';
  const why = off ? flat(await item.innerText()) : '';
  if (off) await a.page.keyboard.press('Escape');
  else await item.click();
  await wait(800);
  return why;
}

/** Every type: a grey one says why and does nothing; the others draw. */
async function eachType(a, ok, what, shot) {
  const all = await types(a);
  ok(
    all.some((t) => t.on),
    `${what}: a type is on (${all.find((t) => t.on)?.name}); buttons ${all.map((t) => t.name + (t.off ? ' ✕' : '')).join(', ')}`,
  );
  for (const t of all) {
    if (t.off) {
      const before = (await types(a)).find((x) => x.on)?.name;
      await press(a, t.name);
      ok(
        !!t.why && (await types(a)).find((x) => x.on)?.name === before,
        `${what}: grey «${t.name}» says why and does nothing: «${t.why}»`,
      );
      continue;
    }
    await press(a, t.name);
    const d = await drawn(a);
    ok(d.marks > 0 || d.texts.length > 0, `${what}: «${t.name}» draws (${d.marks} marks, ${d.texts.length} texts)`);
    ok(!d.cut.length, `${what}: «${t.name}» no text outside the drawing (${d.cut.join(', ')})`);
    await a.shot(`${shot}-${t.name.replace(/\s+/g, '-')}`);
  }
}

export async function flexCharts(run, a) {
  await run(
    'T',
    'charts: each type, grey types say why, 2-4 columns, rows chosen, own row, picture in Excel and print',
    async (ok) => {
      await analyses(a);
      await view(a, 'Σήμερα ανά θάλαμο');
      const g = await grid(a);
      await look(a, 'Γράφημα');
      await a.shot('flex-chart-rooms');
      let d = await drawn(a);
      // a view of the user has no chosen column of its own: the chart starts on the first one
      const values = g.rows.map((r) => r.cells[colOf(g, 'Δύναμη')]);
      ok(
        g.rows.every((r) => d.texts.includes(r.cells[0])) && values.every((v) => d.texts.includes(v)),
        `rooms: names and numbers of the table: ${d.texts.join(' | ')}`,
      );
      await eachType(a, ok, 'rooms, one column', 'flex-chart-rooms');
      await press(a, 'Μπάρες');
      // 2, 3, 4 columns
      for (const name of ['Παρόντες', 'Απόντες', 'Ελεύθεροι']) {
        const why = await addChartCol(a, name);
        const d2 = await drawn(a);
        ok(!why && d2.texts.length > 0, `column «${name}» added: ${d2.marks} marks ${why}`);
      }
      d = await drawn(a);
      ok(
        g.rows.every((r) =>
          ['Δύναμη', 'Παρόντες', 'Απόντες', 'Ελεύθεροι'].every((c) => d.texts.includes(r.cells[colOf(g, c)])),
        ),
        `four columns: every number of the table is there: ${d.texts.join(' ')}`,
      );
      const fifth = await a.page.locator('.tv__col-add').count();
      if (fifth) {
        const why = await addChartCol(a, 'Σε υπηρεσία');
        ok(!!why, `a fifth column is closed with a reason: ${why}`);
      }
      await a.shot('flex-chart-four');
      await eachType(a, ok, 'rooms, four columns', 'flex-chart-four');
      await press(a, 'Μπάρες');
      // rows chosen
      await a.page.locator('.tv__rows-btn').click();
      await wait(400);
      await a.page.locator('.tv__pop-tick', { hasText: 'Θ2' }).click();
      await wait(600);
      await a.page.keyboard.press('Escape');
      await wait(400);
      d = await drawn(a);
      ok(!d.texts.includes('Θ2') && d.texts.includes('Θ1'), `Θ2 is off: ${d.texts.join(' ')}`);
      ok(/3 από 4/.test(await a.page.locator('.tv__rows-btn').innerText()), 'the button says «3 από 4»');
      await a.page.locator('.tv__rows-btn').click();
      await wait(300);
      await a.page.locator('.tv__pop-all button', { hasText: 'Καμία' }).click();
      await wait(600);
      await a.page.keyboard.press('Escape');
      await wait(400);
      await a.shot('flex-chart-none');
      const none = flat((await drawn(a)).all);
      ok(none.length > 0, `no rows: the box says «${none}»`);
      await a.page.locator('.tv__rows-btn').click();
      await wait(300);
      await a.page.locator('.tv__pop-all button', { hasText: 'Όλες' }).click();
      await wait(600);
      await a.page.keyboard.press('Escape');
      // own row in the chart
      await view(a, 'Σήμερα ανά θάλαμο');
      if ((await a.page.locator('table.tv__t').count()) === 0) await look(a, 'Πίνακας');
      await ownRow(a, 'Θ1 + Θ2', 'Άθροισμα', ['Θ1', 'Θ2']);
      await saveOwn(a);
      await look(a, 'Γράφημα');
      d = await drawn(a);
      let has = d.texts.includes('Θ1 + Θ2');
      if (!has) {
        await a.page.locator('.tv__rows-btn').click();
        await wait(300);
        await a.page.locator('.tv__pop-tick', { hasText: 'Θ1 + Θ2' }).click();
        await wait(700);
        await a.page.keyboard.press('Escape');
        await wait(400);
        d = await drawn(a);
        has = d.texts.includes('Θ1 + Θ2');
        ok(has, 'the own row is off at first and can be ticked');
      }
      ok(has && d.texts.includes('30'), `own row in the chart with its number: ${d.texts.join(' ')}`);
      await a.shot('flex-chart-own');
      const f = await excel(a, 'chart-own.xlsx');
      ok(
        !!f && /xl\/media\/.*\.png/.test(execFileSync('unzip', ['-Z1', f], { encoding: 'utf8' })),
        'the Excel has the picture',
      );
      if (f) {
        const png = execFileSync('unzip', ['-p', f, 'xl/media/image1.png'], { maxBuffer: 2e7 });
        (await import('fs')).writeFileSync(path.join(TMP, 'flex-chart-excel.png'), png);
      }
      const printed = await printText(a, 'flex-chart-print.png');
      ok(/ΔΥΝΑΜΗ/.test(printed), 'print opens with the table');
      // soldiers and days
      await view(a, 'Υπηρεσίες του μήνα ανά στρατιώτη');
      await look(a, 'Γράφημα');
      await a.shot('flex-chart-soldiers');
      ok(
        (await types(a)).some((t) => t.name === 'Πόσοι έκαναν'),
        `soldiers: «Πόσοι έκαναν» is offered; on: ${(await types(a)).find((t) => t.on)?.name}`,
      );
      await eachType(a, ok, 'soldiers', 'flex-chart-soldiers');
      await view(a, 'Ο μήνας μέρα με τη μέρα');
      await look(a, 'Γράφημα');
      ok((await types(a)).find((t) => t.on)?.name === 'Γραμμή', 'days open as a line');
      await a.shot('flex-chart-days');
      await eachType(a, ok, 'days', 'flex-chart-days');
      await look(a, 'Πίνακας');
      clean(a, ok, 'charts');
    },
  );
}
