// The «flex» scenarios of bench/tableview-e2e.mjs, in the BUILT app: own rows (Q) and percentages (R) here, time and
// charts in tableview-flex-time.mjs (S T), views and «Σήμερα» in tableview-flex-today.mjs (U), levels and the form in
// tableview-flex-levels.mjs (V) and tableview-flex-form.mjs (W). Fake data only. Dev only.
import { wait } from './levels-kit.mjs';
import { flexOwnRows } from './tableview-flex-rows.mjs';
import { flexPercent } from './tableview-flex-pct.mjs';
import { flexTime } from './tableview-flex-time.mjs';
import { flexCharts } from './tableview-flex-chart.mjs';
import { flexToday } from './tableview-flex-today.mjs';
import { flexLevels } from './tableview-flex-levels.mjs';
import { flexForm } from './tableview-flex-form.mjs';
import { analyses, api } from './tableview-kit.mjs';
import { declare } from './tableview-flex-kit.mjs';

// With no locale (a bare container) Chromium on Linux cannot write localStorage under the Greek folder name of the
// app's data, so what this PC remembers would be gone after a restart. Set before any office starts again.
process.env.LC_ALL ||= 'C.UTF-8';

export async function flexScenarios(run, a, info) {
  let seeded = false;
  // two soldiers are on an «απόσπαση» today, so «Ποσοστό αποσπάσεων» has a number
  const seed = async () => {
    if (seeded) return;
    seeded = true;
    const st = await api(a, 'boot');
    const people = (st.state ?? st).people;
    await analyses(a);
    await declare(a, {
      type: 'APS',
      pids: [people[0].id, people[5].id],
      from: info.today,
      to: info.today,
      note: 'ΣΧΟΛΕΙΟ',
    });
    await a.page.reload();
    await a.page.waitForSelector('.sidenav .navbtn');
    await wait(900);
  };
  const withSeed = (id, title, fn) =>
    run(id, title, async (ok) => {
      await seed();
      await fn(ok);
    });
  await flexOwnRows(withSeed, a, info);
  await flexPercent(withSeed, a, info);
  await flexTime(withSeed, a, info);
  await flexCharts(withSeed, a, info);
  await flexToday(run, a, info);
  await flexLevels(run, a, info);
  await flexForm(withSeed, a, info);
}
