// The own «Έντυπα» of a sample office: three forms made by the app's own form builder.
//
// Purpose: `addForms`: writes the template files into `dir` and saves the forms in the settings.
// Does NOT: place the files in the office (sample.ts moves them).
// Owner layer: scripts (dev tool only).
// Why: the files are real Excel files, so «Έντυπα» works in the sample as in real use.
// Covering test: test/dev-offices-sample.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { kindText } from '../../src/core/model/unitWords';
import { withBuilt } from '../../src/core/reports/builder';
import { defaultPick, newTable } from '../../src/core/reports/picks';
import { PRESETS } from '../../src/core/reports/presets';
import type { Report, RepTpl } from '../../src/core/model/reportTypes';
import { buildTemplate } from '../../src/main/reports';
import { run, type World } from './sampleRun';

const FORMS: [string, string, boolean][] = [
  ['onomastiki', 'Ονομαστική κατάσταση θαλάμων', false],
  ['parousiologio', 'Παρουσιολόγιο', true],
  ['stelexi', 'Δυναμολόγιο στελεχών', false],
];

async function form(w: World, dir: string, presetId: string, name: string, daily: boolean) {
  const pre = PRESETS.find((p) => p.id === presetId);
  if (!pre) return null;
  const kind = pre.kind || 'people';
  const built = await buildTemplate(pre.opts, kind);
  const file = crypto.randomUUID() + '.xlsx';
  fs.writeFileSync(path.join(dir, file), built.data);
  const mtime = Math.round(fs.statSync(path.join(dir, file)).mtimeMs);
  const tpl: RepTpl = {
    id: crypto.randomUUID(),
    name: kindText(name, w.kind, 'ili'),
    file,
    built: pre.opts,
    mtime,
  } as RepTpl;
  const base = {
    id: crypto.randomUUID(),
    name: tpl.name,
    tpl: tpl.id,
    kind,
    sheet: '',
    head: 1,
    cols: [],
    cells: [],
    pick: defaultPick(),
    sort: pre.sort || 'name',
    day: 'today',
    out: 'file',
    ...(daily ? { daily: true } : {}),
    ...(pre.vals ? { vals: pre.vals } : {}),
    ...(pre.bands ? { bands: pre.bands } : {}),
  } as Report;
  const report = withBuilt(base, built, pre.opts);
  const more = report.more?.map((x) => ({ ...x, pick: newTable(x.kind || 'status', x.id).pick }));
  return { tpl, report: more ? { ...report, more } : report };
}

export async function addForms(w: World, dir: string): Promise<void> {
  fs.mkdirSync(dir, { recursive: true });
  const made = [];
  for (const [id, name, daily] of FORMS) {
    const f = await form(w, dir, id, name, daily);
    if (f) made.push(f);
  }
  run(
    w,
    {
      t: 'setSettings',
      settings: { reportTpls: made.map((m) => m.tpl), reports: made.map((m) => m.report) },
      text: 'Έντυπα',
    },
    w.start,
  );
}
