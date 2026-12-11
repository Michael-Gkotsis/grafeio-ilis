// biome-ignore-all format: moved from test/sweep-2026-11-24.test.ts as it is (dense lines); the checks are the same
// Regression sweep of the 24/11 batch, part «old data»: a state saved before the changes of 24/11 (duty limit, cadre-only services)
// loads, fills and exports exactly as before. Apart from the rest of the sweep (test/sweep-2026-11-24.test.ts) only so that both run
// in parallel: the duty simulations are most of the time. Only made-up names.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { Store } from '../src/main/db';
import { apply } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { addDays } from '../src/shared/dates';
import { fillFroura, fillHkai, fillOuts } from '../src/main/exports';
import { simulate } from './duty-sim';
import { CFG, T, WASM, fillDays, run } from './sweep-2026-11-24-fill';

describe('5. παλιά δεδομένα (πριν από τις αλλαγές του 24/11): φορτώνουν, γεμίζουν και βγαίνουν όπως πριν', () => {
  // the two sha1 checks of the 60-day simulations are in test/sweep-2026-11-24-gold.test.ts (same describe, run in parallel)
  it('η παλιά κατάσταση δεν έχει κανένα νέο πεδίο· αποθηκεύεται, ξαναφορτώνει και συμπληρώνει όπως η αρχική', async () => {
    const old = simulate({ seed: 3, n: 40, days: 30 }).s;
    const json = JSON.stringify(old);
    for (const f of ['"dutyMax"', '"dutyMaxPer"', '"accs"', '"cadreGroup"', '"cadreAs"', '"who"']) expect(json.includes(f), f).toBe(false);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-old-'));
    try {
      const st = new Store(dir, WASM); await st.open(); st.commit(old); st.flush(); st.close();
      const st2 = new Store(dir, WASM); await st2.open();
      const loaded = st2.state; st2.close();
      expect(JSON.stringify(loaded.guards)).toBe(JSON.stringify(old.guards));
      expect(loaded.people).toEqual([...old.people].sort((x, y) => x.id - y.id));   // the database gives them in id order
      // the next days, with the same command the UI sends
      const last = Object.keys(old.guards).sort().pop()!;
      let a: AppState = { ...old, people: [...old.people].sort((x, y) => x.id - y.id) }, b = loaded;
      for (let i = 1; i <= 5; i++) { const d = addDays(last, i); a = apply(a, { t: 'autofill', date: d }, { today: d, newId: () => 'a' + i }).state; b = apply(b, { t: 'autofill', date: d }, { today: d, newId: () => 'a' + i }).state; }
      expect(b.guards).toEqual(a.guards);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('με τα νέα χαρακτηριστικά ανενεργά (ομάδα στελεχών, όριο 999 στον καθένα) τα αρχεία βγαίνουν byte-προς-byte ίδια', async () => {
    const old = simulate({ seed: 2, n: 40, days: 30 }); const d = old.days[old.days.length - 1];
    let nw = run(old.s, { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
    nw = run(nw, { t: 'setRules', rules: { ...nw.rules, dutyMax: 999, dutyMaxPer: 'month' }, text: 'όριο' });
    nw = run(nw, { t: 'updatePerson', person: { ...nw.people[0], dutyMax: 999 } });
    const same = async (f: (s: AppState) => Promise<{ data: Buffer }>) => expect(Buffer.compare((await f(old.s)).data, (await f(nw)).data)).toBe(0);
    await same(s => fillFroura(T('froura.xlsx'), s, d));
    await same(s => fillHkai(T('hkai.xlsx'), s, d));
    await same(s => fillOuts(T('exodouxoi.xlsx'), s, d, { outs: undefined, stay: undefined }));
    // and the auto-fill of the next 20 days gives the same seats and warnings
    const a = fillDays(old.s, 20, addDays(d, 1)); const b = fillDays(nw, 20, addDays(d, 1));
    expect(b.s.guards).toEqual(a.s.guards); expect(b.warn).toEqual(a.warn); expect(b.empty).toEqual(a.empty);
  });
});
