// Test by use of the θάλαμοι on other pages, over office levels and desks, in the BUILT Electron app. Dev only, not in CI,
// made-up data only. Files go by hand (save and open dialogs), not through a shared folder, except between desks.
//   Run: npm run build && PLAYWRIGHT=/opt/node-tools/node_modules/playwright xvfb-run -a node bench/rooms-levels-e2e.mjs [--out <folder>]
//   ONLY=F,G runs some of the scenarios (H and I share the same offices, so I needs H).
// F «Αναλύσεις», G «Έντυπα», H a unit with two λόχοι, I «Εντολή» for a bed, J desks, K a λόχος with no drawing, L an old version.
import { results, offices } from './levels-kit.mjs';
import { officePages } from './rooms-levels-pages.mjs';
import { unitScenarios } from './rooms-levels-unit.mjs';
import { deskScenarios } from './rooms-levels-desks.mjs';
import { oldScenarios } from './rooms-levels-old.mjs';

const only = process.env.ONLY?.split(',');
const want = (id) => !only || only.includes(id);

await officePages(want);
await unitScenarios(want);
await deskScenarios(want);
await oldScenarios(want);

const errors = offices.flatMap((o) => (o.errors ?? []).map((e) => `${o.name}: ${e}`));
if (errors.length) console.log('errors\n' + errors.slice(0, 8).join('\n'));
for (const o of offices) await o.stop();
console.log(`${results.filter((r) => r.pass).length} of ${results.length} scenarios PASS`);
process.exit(results.every((r) => r.pass) ? 0 : 1);
