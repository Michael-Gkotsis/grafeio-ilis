// The weapon measures of the values tables («Οπλισμός» page numbers).
//
// Purpose: `weaponMetrics` adds the weapon measures (strength with weapon, in/out of the rack, away, by reason, without
//   weapon, same number, moves of the day) to the catalogue.
// Does NOT: list the other measures (metrics.ts) or look one up (metricLookup.ts).
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: moved out of metrics.ts (the catalogue file may only shrink, #354 adds ΑΠΩΝ). Today with the time, other days
//   all the numbers of the day, as the «Οπλισμός» page.
// Covering tests: test/values.test.ts, test/service-hkcol.test.ts.
import { soldierOn } from '../people/strengthDay';
import { norm } from '../lib/text';
import type { UserLists, WeaponFilter } from '../model/lists';
import { listOf } from '../people/ranks';
import { AUTO_KEY, AWAY_KEY, goneOut, isOut, outPeople, outReasonOf, weaponMatch } from '../weapons/weaponInfo';
import { noSeat, weaponKey } from '../weapons/weaponKeys';
import { movesOn } from '../weapons/weaponSheets';
import { type Metric, S, G, N } from './metricDefs';
import { type VCtx, armPpl, keys, memo, winfo } from './valueCtx';

/** Pushes the weapon measures to `m`. */
export function weaponMetrics(m: Metric[], lists: UserLists | undefined): void {
  const wm = (c: VCtx, f: WeaponFilter) => keys(c.s.people.filter((p) => weaponMatch(f, p, winfo(c))));
  const outs = (c: VCtx) => memo(c, 'wout', () => outPeople([...armPpl(c), ...goneOut(c.s)], winfo(c)));
  m.push(S('w.with', G.w, 'Δύναμη όπλων (σε δύναμη, με αριθμό όπλου)', (c) => wm(c, 'with')));
  for (const t of listOf(lists, 'weaponTypes'))
    m.push(
      S('w.type:' + t, G.w, 'Δύναμη όπλων: ' + t, (c) =>
        keys(c.s.people.filter((p) => weaponMatch('with', p, winfo(c)) && norm(p.wtype) === norm(t))),
      ),
    );
  m.push(
    S('w.type:', G.w, 'Δύναμη όπλων: χωρίς τύπο', (c) =>
      keys(c.s.people.filter((p) => weaponMatch('with', p, winfo(c)) && !norm(p.wtype))),
    ),
  );
  m.push(
    S(
      'w.in',
      G.w,
      'ΕΝΤΟΣ (στον οπλοβαστό)',
      (c) => keys(c.s.people.filter((p) => soldierOn(c.s, p, c.d) && weaponKey(p.weapon) && !isOut(winfo(c), p.id))),
      'Με όπλο και όχι εκτός οπλοβαστού',
    ),
  );
  m.push(
    S(
      'w.out',
      G.w,
      'ΕΚΤΟΣ (σύνολο)',
      (c) => keys(outs(c)),
      'Κινήσεις και ένοπλες υπηρεσίες, μία φορά ο καθένας, όπως η κεφαλίδα του Οπλισμού (και στελέχη σε ένοπλη υπηρεσία)',
    ),
  );
  m.push(
    S('w.out.man', G.w, 'ΕΚΤΟΣ με έξοδο όπλου (χειροκίνητη κίνηση)', (c) =>
      keys(outs(c).filter((p) => outReasonOf(winfo(c), p.id) !== AUTO_KEY && outReasonOf(winfo(c), p.id) !== AWAY_KEY)),
    ),
  );
  m.push(
    S(
      'w.out.away',
      G.w,
      'ΑΠΩΝ (όπλο σε υπηρεσία εκτός στρατοπέδου)',
      (c) => keys(outs(c).filter((p) => outReasonOf(winfo(c), p.id) === AWAY_KEY)),
      'Μέρος του ΕΚΤΟΣ (σύνολο): μετρά ΑΠΩΝ στον Οπλισμό',
    ),
  );
  m.push(
    S('w.out.duty', G.w, 'ΕΚΤΟΣ λόγω ένοπλης υπηρεσίας', (c) =>
      keys(outs(c).filter((p) => outReasonOf(winfo(c), p.id) === AUTO_KEY)),
    ),
  );
  for (const r of listOf(lists, 'weaponOut'))
    m.push(
      S('w.out.r:' + r, G.w, 'ΕΚΤΟΣ λόγω «' + r + '»', (c) =>
        keys(outs(c).filter((p) => norm(outReasonOf(winfo(c), p.id)) === norm(r))),
      ),
    );
  m.push(S('w.without', G.w, 'Χωρίς όπλο (ένοπλοι κατά Σ.Ι.)', (c) => wm(c, 'without')));
  m.push(S('w.unarmed', G.w, 'Άοπλοι με όπλο', (c) => wm(c, 'unarmed')));
  m.push(S('w.dup', G.w, 'Ίδιος αριθμός ή ίδια θέση', (c) => wm(c, 'dup')));
  m.push(S('w.noseat', G.w, 'Χωρίς θέση στον οπλοβαστό', (c) => keys(c.s.people.filter(noSeat))));
  m.push(S('w.return', G.w, 'Να παραδώσουν (εκτός δύναμης με όπλο)', (c) => wm(c, 'return')));
  m.push(
    N(
      'w.moves.out',
      G.w,
      'Έξοδοι όπλων της μέρας',
      (c) => movesOn(c.s.weaponLog, c.d).filter((x) => x.outDay === c.d).length,
    ),
  );
  m.push(
    N(
      'w.moves.in',
      G.w,
      'Είσοδοι όπλων της μέρας',
      (c) => movesOn(c.s.weaponLog, c.d).filter((x) => x.inDay === c.d).length,
    ),
  );
}
