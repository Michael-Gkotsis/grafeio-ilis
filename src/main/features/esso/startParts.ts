// Small parts of «Νέα ΕΣΣΟ…» that `startEsso` calls: the men who stay, the arrival day of the new men, the history line.
//
// Purpose: `stayOf` (the ids the wizard sent, checked against the soldiers in strength), `markNewMen` (arrival day and ΕΣΣΟ
//   of the men who came with the new file), `startAudit` (the line of the history), `allowCadreFiles`.
// Does NOT: archive, import a file or show anything (start.ts, ipc.ts).
// Owner layer: main (architecture), `features/esso`. Imports app/*, the pure ΕΣΣΟ rules.
// Why: `startEsso` is over 80 lines and may not grow (ratchet), so what PR 2.2 adds lives here.
// Covering test: test/pr22-esso-stay.test.ts (the pure parts), test/esso.test.ts.
import { nowHM, today } from '../../../shared/dates';
import type { EssoStart } from '../../../shared/api';
import { essoName, essoPersonTxt, type Esso } from '../../../shared/esso';
import { markArrivals } from '../../../core/esso/stayPlan';
import { cleanRows } from '../../../core/esso/fastRows';
import { applyRooms, cleanBeds } from '../../../core/esso/roomPlan';
import { roomCfg } from '../../../core/model/settingsAccess';
import type { ImportRow } from '../../../core/model/importRow';
import type { AppState } from '../../../core/model/state';
import { srcMeta } from '../../app/bindings';
import { store } from '../../app/state';
import { runCmd } from '../commands';

/** The soldiers in strength whose ids the wizard sent; ids that are not soldiers in strength are ignored. */
export function stayOf(o: Pick<EssoStart, 'stay'>, s: Pick<AppState, 'people'>): Set<number> {
  const ids = new Set(Array.isArray(o.stay) ? o.stay.filter((x) => Number.isInteger(x)) : []);
  return new Set(s.people.filter((p) => p.active && ids.has(p.id)).map((p) => p.id));
}

/** The men who came with the new file get the first day of the series as arrival day, and the ΕΣΣΟ of the wizard. */
export function markNewMen(before: ReadonlySet<number>, e: Esso) {
  store.commit(markArrivals(store.state, before, e, today()));
}

/** The cadre files stay linked: the app may read and write them in the new series. */
export function allowCadreFiles() {
  const src = store.state.settings.sources || {};
  srcMeta.allow([src.cadres?.file || '', src.cadreAbs?.file || '']);
}

/** The history line of a new series: what was archived and where, and how many men stayed. */
export function startAudit(e: Esso, old: Esso | null, people: number, dir: string, stay: number) {
  store.addAudit(
    {
      at: nowHM(),
      day: today(),
      text:
        'Νέα ΕΣΣΟ: ' +
        essoName(e) +
        '. Η προηγούμενη (' +
        (old ? essoName(old) : 'χωρίς όνομα') +
        ', ' +
        people +
        ' σε δύναμη) κρατήθηκε στο ' +
        dir +
        ' και ξαναφορτώνεται από Ρυθμίσεις › ΕΣΣΟ › Επαναφορά' +
        (stay ? '. Έμειναν ' + stay + ' στρατιώτες με ό,τι είχαν' : ''),
      files: [],
      source: 'app',
      undoable: false,
    },
    null,
  );
}

/** The bed limits the wizard sent for the new settings: only rooms of the unit; undefined = the request has none (settings stay). */
export function bedsOf(o: Pick<EssoStart, 'beds'>, prev: Pick<AppState, 'settings'>): Record<string, number> | undefined {
  return o.beds === undefined ? undefined : cleanBeds(o.beds, roomCfg(prev.settings).n);
}

/** The rows of a roster file with the rooms the wizard chose (PB.4b): same rows when it chose none. */
export const roomRows = (rows: ImportRow[], o: Pick<EssoStart, 'rooms'>): ImportRow[] => applyRooms(rows, o.rooms);

/** The name of the new empty roster file the wizard asked for (cut to 120 letters), or undefined. */
export const rosterNameOf = (o: Pick<EssoStart, 'rosterName'>): string | undefined =>
  typeof o.rosterName === 'string' ? o.rosterName.slice(0, 120) : undefined;

/**
 * The men typed in «Γράψε τους γρήγορα» go in through `importPeople`, the command of the Excel rows (PB.4b). They are in the
 * state BEFORE the new Δυναμολόγιο is made, so the linked file follows the app and has them.
 * @returns the warnings (empty when all went in, or when no table was sent)
 */
export function importTyped(o: EssoStart, e: Esso, stayCount: number): string[] {
  const rows = roomRows(cleanRows(o.rows, essoPersonTxt(e)), o);
  if (!rows.length) return [];
  const before = new Set(store.state.people.map((p) => p.id));
  const r = runCmd({ t: 'importPeople', rows, source: 'Γρήγορος πίνακας', deactivateMissing: !stayCount });
  if (!r.ok) return ['Δεν μπήκαν οι στρατιώτες του πίνακα: ' + r.error];
  markNewMen(before, e);
  return [];
}
