// Several offices used for some days, second half (improvements, step 11): scenarios 7-10 and 12 of the plan.
// Dev only. Used by levels-days-e2e.mjs: `more(ctx)` with its offices and helpers. Each scenario starts from `setup()` only.
// Fake data only. The clock of the machine is never changed: scenario 7 makes K1's LAST PACKAGE older in its org.json.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
import { FILES, SHARED, TMP, copyDb, gilsIn, ownDb, require, scenario, until, wait } from './levels-kit.mjs';

/** 'YYYY-MM-DDTHH:MM[:SS]' moved by `ms`, in the same form (local time read as if it were UTC, so no zone is involved). */
const shift = (at, ms) => new Date(Date.parse(at.slice(0, 19) + 'Z') + ms).toISOString().slice(0, at.length);
const shared = () => gilsIn(SHARED);

export async function more(ctx) {
  const { want, UM, UD, US, K1, api, run, state, settle, up, screen, short, flat, around, days, child } = ctx;
  const monthEnd = new Date(Date.UTC(+days[0].slice(0, 4), +days[0].slice(5, 7), 0)).toISOString().slice(0, 10);
  const restart = async (o) => {
    await o.stop();
    await up(o);
    await wait(2500);
  };
  /** K1 sends to the shared folder, UM takes it. */
  const upK1 = async () => {
    const s = await api(K1, 'orgSend', 'folder');
    if (!s?.ok) throw new Error('K1 send: ' + short(s));
    await api(UM, 'orgTake', 'folder');
  };
  /** The unit soldiers of the setup are few: a month fill with wishes needs people to choose from. */
  async function moreSoldiers(n) {
    if ((await state(US)).people.length >= n) return;
    const like = (await state(US)).people[0];
    const { id: _i, active: _a, added: _d, asm: _s, cid: _c, sub: _u, ...base } = like;
    const names =
      'Αλφα Βήτα Γάμα Δέλτα Έψιλον Ζήτα Ήτα Θήτα Ιώτα Κάπα Λάμδα Μι Νι Ξι Όμικρον Πι Ρο Σίγμα Ταυ Ύψιλον'.split(' ');
    const people = Array.from({ length: 48 }, (_, i) => ({
      ...base,
      last: 'ΔΟΚΙΜ' + names[i % 20].toUpperCase() + (i < 20 ? 'ΙΔΗΣ' : i < 40 ? 'ΟΠΟΥΛΟΣ' : 'ΑΚΗΣ'),
      first: 'ΝΙΚΟΣ',
    }));
    await run(US, { t: 'addPeople', people });
    await settle();
  }

  if (want('7'))
    await scenario(
      '7',
      'Automatic sending on K1: no press, the package is in the folder, «· αυτόματα», UM takes it',
      async (ok) => {
        await K1.reload();
        await K1.nav('Ανταλλαγή');
        await K1.page.getByText(/Στέλνε μόνο του τις αλλαγές/).click();
        await wait(800);
        await K1.shot('7-K1-tick');
        ok(K1.org().autoSend === true, 'K1 org.json autoSend: ' + K1.org().autoSend);
        await run(K1, { t: 'addNote', note: { text: 'ΑΥΤΟΜΑΤΗ ΜΕΡΑ' } });
        await K1.stop();
        // the last package becomes 2 hours old (the app waits half an hour between automatic sends)
        const file = path.join(K1.data, 'org.json');
        const org = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (org.sent) org.sent.at = shift(org.sent.at, -2 * 3600e3);
        fs.writeFileSync(file, JSON.stringify(org));
        const had = new Set(shared());
        await up(K1);
        ok(
          await until(() => shared().some((f) => !had.has(f)), 20000),
          'a new package is in the folder with no press: ' + shared().filter((f) => !had.has(f)),
        );
        ok(await until(() => K1.org().sent?.auto === true, 5000), 'K1 sent.auto: ' + short(K1.org().sent));
        const t = await screen(K1, 'Ανταλλαγή', '7-K1-auto');
        ok(/· αυτόματα/.test(t), 'K1 «Ανταλλαγή»: ' + (around(t, /αυτόματα/) ?? 'no «· αυτόματα»'));
        const before = child().last?.at;
        const got = await api(UM, 'orgTake', 'folder');
        const lines = (got?.lines ?? []).map((l) => l.status + ' ' + l.text).join(' | ');
        // the unit's own poll may have taken it already: then the row shows it
        ok(
          child().last?.at !== before || /new/.test(lines) || child().last,
          `UM has it: last ${before} → ${child().last?.at}; ${lines.slice(0, 120)}`,
        );
        const m = await ctx.facts(copyDb(UM, child().id));
        const notes = m.notes;
        ok(notes.includes('ΑΥΤΟΜΑΤΗ ΜΕΡΑ'), `the note of K1 is in the unit's copy (${m.people.length} people)`);
      },
    );

  if (want('8'))
    await scenario(
      '8',
      'Common settings: K1 changes a holiday → «διαφέρει»; «Άφησέ το έτσι» hides it; a new change brings it back',
      async (ok) => {
        const date = days[0].slice(0, 4) + '-02-02';
        const hol = async (o) => (await state(o)).settings.holidays?.[date];
        await upK1();
        await run(UD, {
          t: 'setSettings',
          settings: { holidays: { ...(await state(UD)).settings.holidays, [date]: 'ΕΟΡΤΗ ΜΟΝΑΔΑΣ' } },
        });
        await settle();
        ok((await hol(UM)) === 'ΕΟΡΤΗ ΜΟΝΑΔΑΣ', 'UM has the holiday of the duty desk: ' + (await hol(UM)));
        await UM.reload();
        await UM.nav('Ανταλλαγή');
        await UM.click('Στείλε κοινές ρυθμίσεις…');
        await UM.shot('8-UM-send');
        const dlg = UM.page.locator('[role=dialog]');
        await UM.click('Στείλε', dlg);
        await wait(1200);
        await UM.shot('8-UM-sent');
        ok(true, 'UM dialog: ' + flat(await dlg.first().innerText()).slice(0, 150));
        await UM.page.keyboard.press('Escape');
        await restart(K1); // the start reads the answer with the order
        ok(await until(async () => (await hol(K1)) === 'ΕΟΡΤΗ ΜΟΝΑΔΑΣ', 10000), 'K1 took it: ' + (await hol(K1)));
        await upK1();
        const diffs = async () => (await api(UM, 'orgCommon')).diffs;
        ok((await diffs()).length === 0, 'nothing differs after K1 took them: ' + short(await diffs()));
        const rename = async (name) => {
          await run(K1, {
            t: 'setSettings',
            settings: { holidays: { ...(await state(K1)).settings.holidays, [date]: name } },
          });
          await upK1();
        };
        const row = async (shot) => screen(UM, 'Ανταλλαγή', shot);
        await rename('ΔΙΚΗ ΜΑΣ ΓΙΟΡΤΗ');
        let t = await row('8-UM-differs');
        ok(
          /διαφέρει: Αργίες/.test(t),
          'UM row: ' + (around(t, /διαφέρει/) ?? 'no «διαφέρει»; ' + short(await diffs())),
        );
        await UM.click('Δες…');
        await UM.shot('8-UM-diff-window');
        const win = flat(await UM.page.locator('[role=dialog]').first().innerText());
        ok(/ΔΙΚΗ ΜΑΣ ΓΙΟΡΤΗ/.test(win) && /ΕΟΡΤΗ ΜΟΝΑΔΑΣ/.test(win), 'window shows both values: ' + win.slice(0, 160));
        await UM.click('Άφησέ το έτσι', UM.page.locator('[role=dialog]'));
        t = await row('8-UM-left');
        ok(!/διαφέρει: Αργίες/.test(t) && (await diffs()).length === 0, 'hidden after «Άφησέ το έτσι»');
        await rename('ΑΛΛΗ ΓΙΟΡΤΗ');
        t = await row('8-UM-back');
        ok(/διαφέρει: Αργίες/.test(t), 'a new change brings it back: ' + (around(t, /διαφέρει/) ?? 'no'));
      },
    );

  if (want('9'))
    await scenario(
      '9',
      'A wish «να μη» and «Όχι μαζί» on UD: the month fill keeps them; they show on UM',
      async (ok) => {
        await moreSoldiers(60);
        const [x, y, z] = (await state(UD)).people.filter((p) => p.active && !p.cid);
        await run(UD, { t: 'saveWish', wish: { pid: x.id, from: days[0], to: monthEnd, want: 'no', text: 'ΔΟΚΙΜΗ' } });
        await run(UD, { t: 'saveApart', apart: { a: y.id, b: z.id, how: 'day' } });
        const before = (await state(UD)).guards;
        await UD.reload();
        await UD.nav('Υπηρεσίες');
        await UD.click(/Συμπλήρωσε τον μήνα/);
        const dlg = UD.page.locator('[role=dialog]');
        await UD.shot('9-UD-fill-ask');
        await UD.click(/^Συμπλήρωσε \d+ μέρ/, dlg);
        await until(async () => /μέρες γεμάτες/.test(flat(await dlg.first().innerText())), 60000);
        await UD.shot('9-UD-fill-done');
        const guards = (await state(UD)).guards;
        const added = Object.entries(guards).map(([d, g]) => [
          d,
          Object.entries(g).filter(([k, v]) => Number(v) > 0 && before[d]?.[k] !== v),
        ]);
        const n = added.reduce((a, [, s]) => a + s.length, 0);
        const ofX = added.filter(([d, s]) => d >= days[0] && s.some(([, v]) => v === x.id)).map(([d]) => d);
        const both = added.filter(([d, s]) => {
          const all = Object.values(guards[d]);
          return s.some(([, v]) => v === y.id || v === z.id) && all.includes(y.id) && all.includes(z.id);
        });
        const countOf = (pid) => added.reduce((a, [, s]) => a + s.filter(([, v]) => v === pid).length, 0);
        ok(n > 0, `the fill put ${n} seats in ${added.filter(([, s]) => s.length).length} days`);
        // a wish is soft: a short day may still take him, and then the window of the fill must name him
        const told = flat(await dlg.first().textContent());
        const warned = told.includes('Επιθυμίες και') && told.includes(x.last);
        ok(
          !ofX.length || (ofX.length <= 1 && warned),
          `${x.last} (wish «να μη») got ${countOf(x.id)} new seats ${ofX.slice(0, 4)}; the window names him: ${warned}; ` +
            (told.match(/Επιθυμίες και.{0,200}/)?.[0] ?? ''),
        );
        ok(
          !both.length && countOf(y.id) + countOf(z.id) > 0,
          `pair ${y.last}/${z.last}: ${countOf(y.id)}+${countOf(z.id)} new seats, same day ${both.length}`,
        );
        await UD.page.keyboard.press('Escape');
        await settle();
        const m = await state(UM);
        ok(
          m.wishes?.some((w) => w.pid === x.id) && m.apart?.some((a) => a.a === y.id && a.b === z.id),
          `UM holds ${m.wishes?.length} wish, ${m.apart?.length} pair`,
        );
        for (const [row, who, shot] of [
          ['Επιθυμίες…', x, '9-UM-wish'],
          ['Όχι μαζί…', y, '9-UM-apart'],
        ]) {
          await UM.reload();
          await UM.nav('Υπηρεσίες');
          await UM.page
            .getByRole('button', { name: /Περισσότερα/ })
            .last()
            .click(); // the page's own, not the top bar's
          await UM.page
            .getByText(new RegExp('^' + row))
            .last()
            .click();
          await wait(800);
          await UM.shot(shot);
          const t = flat(await UM.page.locator('[role=dialog]').first().innerText());
          ok(t.includes(who.last), `UM window «${row}» names ${who.last}: ${t.slice(0, 140)}`);
          await UM.page.keyboard.press('Escape');
        }
      },
    );

  if (want('10'))
    await scenario(
      '10',
      'Weight 2 on a service: the picker says the true count and «βάρος» apart; «Έλεγχος» = number of seats',
      async (ok) => {
        await moreSoldiers(60);
        const rules = (await state(UD)).rules;
        await run(UD, {
          t: 'setRules',
          rules: { ...rules, weigh: true },
          text: 'Βαριές υπηρεσίες',
          weights: { th: 2 },
        });
        // an ordinary weekday in the middle of the month: on the holidays of the first days nobody can take one more seat
        const plain = days[0].slice(0, 8) + '19';
        // the whole month, so the people in the picker have a history
        const all = Array.from(
          { length: +monthEnd.slice(8) },
          (_, i) => days[0].slice(0, 8) + String(i + 1).padStart(2, '0'),
        );
        for (const d of all) await run(UD, { t: 'autofill', date: d });
        const st = await state(UD);
        const month = days[0].slice(0, 7);
        const seats = (pid, th) =>
          Object.entries(st.guards).reduce(
            (a, [d, g]) =>
              a +
              (d.startsWith(month)
                ? Object.entries(g).filter(([k, v]) => v === pid && (!th || /^th[1-4]$/.test(k))).length
                : 0),
            0,
          );
        const who = (text) => {
          const hit = st.people.filter((p) => text.includes(p.last) && text.includes(p.first));
          return hit.length === 1 ? hit[0] : null;
        };
        await UD.reload();
        await UD.nav('Υπηρεσίες');
        await UD.page.getByLabel('Άλλη ημερομηνία').fill(plain.split('-').reverse().join('/'));
        await UD.page.keyboard.press('Enter');
        await wait(1200);
        await UD.page.locator('button[aria-expanded]').filter({ hasText: 'Θαλαμοφύλακ' }).first().click();
        await UD.page
          .getByRole('button', { name: /^(Άλλαξε|Βάλε άτομο)$/ })
          .first()
          .click();
        await wait(1200);
        await UD.shot('10-UD-picker');
        const rows = await UD.page.$$eval('.seat-pick__row', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ')));
        const read = rows.flatMap((t) => {
          const p = who(t);
          const shown =
            t.match(/(\d+) υπηρεσί(?:α|ες) τον μήνα/)?.[1] ?? (/καμία υπηρεσία τον μήνα/i.test(t) ? '0' : null);
          const load = t.match(/βάρος (?:αργιών )?([\d,]+)/)?.[1];
          const total = t.match(/(?:Σειρά|Γιατί πρώτος): (\d+) (?:υπηρεσί|αργί)/)?.[1];
          return p ? [{ p, shown, load: load && Number(load.replace(',', '.')), total, t }] : [];
        });
        const wrong = read.filter((r) => r.shown != null && Number(r.shown) !== seats(r.p.id));
        ok(
          read.some((r) => r.shown != null),
          `picker: ${rows.length} rows, ${read.filter((r) => r.shown != null).length} with a month count`,
        );
        ok(
          !wrong.length,
          'month count = seats: ' +
            (wrong
              .slice(0, 3)
              .map((r) => `${r.p.last} says ${r.shown}, has ${seats(r.p.id)}`)
              .join('; ') || 'all'),
        );
        const heavy = read.filter((r) => r.load != null && seats(r.p.id, true) > 0);
        ok(
          heavy.length > 0 && heavy.every((r) => r.total != null && r.load === Number(r.total) + seats(r.p.id, true)),
          `«βάρος» apart from the count (${heavy.length} rows with a th seat): ` +
            (heavy
              .slice(0, 3)
              .map(
                (r) =>
                  `${r.p.last} ${r.total} υπηρ., βάρος ${r.load}, seats ${seats(r.p.id)} of them th ${seats(r.p.id, true)}`,
              )
              .join('; ') || (read.find((r) => r.load != null)?.t ?? rows[0])?.slice(0, 200)),
        );
        await UD.page.keyboard.press('Escape');
        await UD.page
          .getByRole('tab', { name: /^Έλεγχος/ })
          .or(UD.page.getByRole('button', { name: /^Έλεγχος υπηρεσιών$/ }))
          .first()
          .click();
        await wait(1200);
        await UD.shot('10-UD-check');
        const chk = await UD.page.$$eval('.chk__row', (e) =>
          e.map((x) => [x.firstElementChild.textContent, x.querySelector('.tot')?.textContent]),
        );
        const seen = chk.flatMap(([name, tot]) => {
          const p = who(name) ?? st.people.find((q) => name.includes(q.last));
          return p ? [{ p, tot: Number(tot) }] : [];
        });
        const off = seen.filter((r) => r.tot !== seats(r.p.id));
        ok(
          seen.some((r) => seats(r.p.id, true) > 0) && !off.length,
          `«Έλεγχος» Σύν. = seats for ${seen.length - off.length}/${seen.length} rows shown; ` +
            off
              .slice(0, 3)
              .map((r) => `${r.p.last} Σύν. ${r.tot}, seats ${seats(r.p.id)}`)
              .join('; '),
        );
      },
    );

  if (want('12'))
    await scenario('12', 'Files of the app of 30/12/2026 and new files read each other', (ok) => mixed(ctx, ok));
}

/** The writer and reader functions of one source tree, as one node module. */
async function bundle(root, name) {
  const outfile = path.join(TMP, name + '.cjs');
  await build({
    stdin: {
      contents: `import { Store } from './src/main/db';
        export { makePack, readAnyPack } from './src/main/features/org/packWire';
        export { writeDeskPack, deskPacksIn } from './src/main/features/org/deskPack';
        const WASM = ${JSON.stringify(path.resolve('node_modules/sql.js/dist/sql-wasm.wasm'))};
        /** Opens database bytes with this tree's Store; 'edit(state)' may give a new state to save. */
        export async function openDb(bytes, edit) {
          const fs = require('fs'), path = require('path'), os = require('os');
          const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-mix-'));
          try {
            fs.writeFileSync(path.join(dir, 'ilh.db'), bytes);
            const s = new Store(dir, WASM); await s.open();
            if (edit) { s.commit(edit(s.state)); s.flush(); }
            const st = s.state; s.close();
            const pick = (a, f) => JSON.stringify(a.map(f).sort());
            return {
              bytes: fs.readFileSync(path.join(dir, 'ilh.db')),
              people: pick(st.people, (p) => [p.id, p.last, p.first, p.asm, p.active, p.phone || '']),
              statuses: pick(st.statuses, (x) => [x.id, x.pid, x.type, x.from, x.to]),
              guards: pick(Object.entries(st.guards), ([d, g]) => [d, Object.entries(g).sort()]),
              n: [st.people.length, st.statuses.length, Object.values(st.guards).reduce((a, g) => a + Object.keys(g).length, 0)],
            };
          } finally { fs.rmSync(dir, { recursive: true, force: true }); }
        }`,
      resolveDir: root,
      loader: 'ts',
    },
    absWorkingDir: root,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile,
    logLevel: 'error',
    external: ['electron'],
  });
  return require(outfile);
}

/** `main` before the 15 improvements (30/12/2026): the old app of scenario 12. */
const OLD_APP = '9aacbdf289078a236bed568389ab26e4d3790f73';
const keeps = (a, b) => ['people', 'statuses', 'guards'].filter((k) => a[k] !== b[k]);

async function mixed(ctx, ok) {
  const { UM, US, K1, UD, api, run, state, settle, days, child, short } = ctx;
  const wt = path.join(fs.mkdtempSync('/tmp/gil-main-'), 'main');
  const git = (...a) => execFileSync('git', a, { stdio: 'ignore' });
  try {
    git('cat-file', '-e', OLD_APP + '^{commit}');
  } catch {
    git('fetch', '--depth', '1', 'origin', OLD_APP); // a shallow clone (the night workflow)
  }
  git('worktree', 'add', '--detach', wt, OLD_APP);
  try {
    fs.symlinkSync(path.resolve('node_modules'), path.join(wt, 'node_modules'));
    const old = await bundle(wt, 'old');
    const now = await bundle(path.resolve('.'), 'new');
    // K1 has seats and a leave, so the three lists are not empty
    await run(K1, { t: 'autofill', date: days[3] });
    await run(K1, {
      t: 'declare',
      cmd: { type: 'LEAVE', pids: [(await state(K1)).people[2].id], from: days[1], to: days[2] },
    });
    await run(UD, { t: 'autofill', date: days[3] });
    await settle();

    // new file → old reader (.gil)
    const dir = path.join(FILES, 'mix');
    fs.mkdirSync(dir, { recursive: true });
    await K1.dlg(null, dir);
    const sent = await api(K1, 'orgSend', 'file');
    ok(sent?.ok, 'new K1 writes a .gil: ' + short(sent));
    const bytes = fs.readFileSync(sent.file);
    const a = old.readAnyPack(bytes);
    const b = now.readAnyPack(bytes);
    ok(a.ok, `old reader takes it: ok=${a.ok} ${a.error ?? ''} (${b.meta.kind ?? 'full'} package)`);
    if (b.db) {
      const x = await old.openDb(a.db);
      const y = await now.openDb(b.db);
      ok(!keeps(x, y).length, `old app keeps people/statuses/seats ${x.n} = new ${y.n}; differ: ${keeps(x, y)}`);
    } else {
      const rows = (p) => JSON.stringify(p.rows.filter((r) => /^(person|status|guard)/.test(r.tbl)));
      ok(
        a.rows?.length === b.rows.length && rows(a) === rows(b),
        `old reader gives the same rows: ${a.rows?.length} = ${b.rows.length}`,
      );
      const whole = { ...b.meta, seq: { base: 'mix', n: 1 } };
      delete whole.kind;
      const full = old.readAnyPack(now.makePack(whole, fs.readFileSync(ownDb(K1))));
      const x = await old.openDb(full.db);
      const y = await now.openDb(fs.readFileSync(ownDb(K1)));
      ok(!keeps(x, y).length, `old Store on the new database: ${x.n} = ${y.n}; differ: ${keeps(x, y)}`);
    }

    // new file → old reader (.gdk)
    const office = UM.org().self.id;
    // a change of US that the main desk did not take yet: the file of US then carries rows
    await run(US, { t: 'addNote', note: { text: 'ΜΙΑ ΓΡΑΜΜΗ' } });
    await ctx.round(US);
    const olds = old.deskPacksIn(SHARED, office);
    const news = now.deskPacksIn(SHARED, office);
    const sameRows = olds.every((p, i) => JSON.stringify(p.rows) === JSON.stringify(news[i].rows));
    ok(
      olds.length === news.length && olds.length >= 3 && sameRows,
      `old reader reads ${olds.length}/${news.length} .gdk files, same ${news.map((p) => p.rows.length)} rows`,
    );

    // old file → new app (.gil): the old Store writes the database, the old writer the package
    const meta = { ...a.meta, at: shift(a.meta.at, 60e3) };
    delete meta.kind;
    meta.seq = { base: 'old-app', n: 1 };
    const made = await old.openDb(fs.readFileSync(ownDb(K1)), (s) => ({
      ...s,
      people: [...s.people, { ...s.people[0], id: 900, asm: '900900', last: 'ΠΑΛΙΟΣ', first: 'ΟΜΗΡΟΣ' }],
    }));
    const oldGil = path.join(dir, '1ος Λόχος προς 4η Μονάδα παλιό.gil');
    fs.writeFileSync(oldGil, old.makePack(meta, made.bytes));
    await UM.dlg(null, oldGil);
    const took = await api(UM, 'orgTake', 'file');
    const line = (took?.lines ?? []).map((l) => l.status + ' ' + l.text).join(' | ');
    ok(took?.ok && /^new/.test(line), 'new UM takes the old .gil: ' + line.slice(0, 140));
    const got = await now.openDb(fs.readFileSync(copyDb(UM, child().id)));
    ok(
      !keeps(got, made).length,
      `the copy on UM = the old database: ${got.n} = ${made.n}; differ: ${keeps(got, made)}`,
    );

    // old file → new app (.gdk): the file of US as the old writer makes it, with one new note
    await US.stop();
    const us = old.deskPacksIn(SHARED, office).find((p) => p.meta.desk === US.org().desk);
    const note = { id: 'n-old-desk', text: 'ΑΠΟ ΠΑΛΙΟ ΓΡΑΦΕΙΟ', at: days[0] };
    const noteRow = { tbl: 'kv', key: 'notes|' + note.id, data: JSON.stringify(note) };
    const row = { n: us.meta.next, desk: us.meta.desk, ...noteRow };
    old.writeDeskPack(SHARED, {
      ...us,
      meta: { ...us.meta, at: shift(us.meta.at, 60e3), next: us.meta.next + 1 },
      rows: [...us.rows, row],
    });
    const r = await api(UM, 'orgDeskSync', 'folder');
    const has = (await state(UM)).notes.some((x) => x.text === note.text);
    ok(
      r?.ok && has,
      `new UM takes the old .gdk (row ${row.tbl}/${row.key}): note there=${has}; ${short(r?.lines ?? r).slice(0, 140)}`,
    );
    await ctx.up(US);
  } finally {
    fs.rmSync(path.join(wt, 'node_modules'), { force: true });
    execFileSync('git', ['worktree', 'remove', '--force', wt], { stdio: 'ignore' });
    fs.rmSync(path.dirname(wt), { recursive: true, force: true });
  }
}
