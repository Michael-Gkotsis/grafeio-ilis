// Handlers: settings, the ΗΚΑΙ rows the user added and the «printed» mark.
//
// Purpose: The handlers of `setSettings`, `setHkRows`, `printed`. Each one is the old `case` body of `run`,
//   unchanged.
// Does NOT: handle the duty forms and their blocks (phases.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Phase 2.7 split of the old 3100-line commands.ts: the `switch` of `run` became a typed handler map, one
//   function per command type, grouped by topic, so every command can be read and tested on its own. The bodies are
//   the old `case` bodies, unchanged.
// Covering tests: test/lists.test.ts, test/golden-outputs.test.ts, test/rules.test.ts, test/duty-fuzz*.test.ts.
import type { AppState } from '../../model/state';
import { guessHk, hkClaimOf, hkRowList } from '../../people/hkRows';
import { applyHkCols } from '../../people/hkCols';
import { HK } from '../../model/unit';
import type { CommandOf, Result } from '../types';
import type { Settings } from '../../model/settings';
import { FOLLOW_DEFAULT, cleanHeads, cleanHeadUse } from '../../forms/docHead';
import { cleanImages } from '../../reports/images';
import { dirTail } from '../../lib/folderTail';

/**
 * Document headers and «Έντυπα» pictures in a `setSettings`: the headers are cleaned and keep only what exists; a form
 * whose header no longer exists (removed) goes back to «Όπως σήμερα»; its pictures are cleaned.
 * @decision Michael 13/11: document headers.
 */
function cleanHeadSettings(changed: Partial<Settings>, settings: Settings): void {
  if ('heads' in changed || 'headUse' in changed) {
    settings.heads = cleanHeads(settings.heads);
    settings.headUse = cleanHeadUse(settings.headUse, settings.heads);
    if (!settings.heads) delete settings.heads;
    if (!settings.headUse) delete settings.headUse;
  }
  if (('heads' in changed || 'reports' in changed) && settings.reports?.some((r) => r.hdId || r.images)) {
    const known = new Set((settings.heads || []).map((h) => h.id));
    settings.reports = settings.reports.map((r) => {
      const { hdId, images, ...rest } = r;
      const im = cleanImages(images);
      return {
        ...rest,
        ...(hdId && (hdId === FOLLOW_DEFAULT || known.has(hdId)) ? { hdId } : {}),
        ...(im ? { images: im } : {}),
      };
    });
  }
}

/** Handler of the command `setSettings`. */
export function handleSetSettings(s: AppState, c: CommandOf<'setSettings'>): Result {
  const settings = { ...s.settings, ...c.settings };
  cleanHeadSettings(c.settings, settings);
  const toUnit = c.settings.mode === 'unit' && s.settings.mode !== 'unit';
  // the user changed the duty form by hand in unit mode: his choice, the way back to centre mode leaves it alone
  if ('phase' in c.settings && c.settings.phase !== s.settings.phase) delete settings.unitSpen;
  // first time in unit mode: the duty form starts from the «ΦΡΟΥΡΑ» form (the ΣΠΕΝ one, with all posts); own forms stay
  if (toUnit && settings.phase === 'sven') {
    settings.phase = 'spen';
    settings.unitSpen = true;
  }
  // back to centre mode: if the switch put ΣΠΕΝ (and it has not changed since), the form goes back to ΣΒΕΝ (check Π6)
  if (s.settings.mode === 'unit' && c.settings.mode !== undefined && c.settings.mode !== 'unit') {
    if (settings.unitSpen && settings.phase === 'spen') settings.phase = 'sven';
    delete settings.unitSpen;
  }
  // first time in unit mode: newcomers start from the average, only if it was never set (Michael, 13/11)
  if (toUnit && s.rules.newAvg === undefined)
    return {
      state: { ...s, settings, rules: { ...s.rules, newAvg: true } },
      text:
        'Ρυθμίσεις: ' + c.text + ' (άνοιξε και το «Οι νέοι ξεκινούν από τον μέσο όρο», γιατί δεν είχε οριστεί ποτέ)',
      files: [],
    };
  return { state: { ...s, settings }, text: 'Ρυθμίσεις: ' + c.text, files: [] };
}
/** Handler of the command `setHkRows`. */
export function handleSetHkRows(s: AppState, c: CommandOf<'setHkRows'>): Result {
  const before = s.settings.lists;
  const lists = { ...(before || {}), hkRows: c.rows };
  const rows = new Set(hkRowList(lists));
  // other names: only for rows that exist, without blanks
  const names = Object.fromEntries(
    Object.entries(c.names || before?.hkNames || {})
      .map(([k, v]) => [k, (v || '').trim().replace(/\s+/g, ' ')])
      .filter(([k, v]) => v && rows.has(k)),
  );
  if (Object.keys(names).length) lists.hkNames = names;
  else delete lists.hkNames;
  const cadreList = s.cadreList.map((x) => {
    const claim = hkClaimOf(lists, x.rank, x.origin);
    if (claim) return claim === x.hk ? x : { ...x, hk: claim };
    // his row was deleted or no longer collects his rank: he goes where he would go without it
    return !rows.has(x.hk) || hkClaimOf(before, x.rank, x.origin) === x.hk
      ? { ...x, hk: guessHk(x.rank, lists, x.origin) }
      : x;
  });
  const only = (o: Record<string, number> | undefined) =>
    o && Object.fromEntries(Object.entries(o).filter(([k]) => rows.has(k)));
  const hkai = s.settings.hkai?.prov ? { ...s.settings.hkai, prov: only(s.settings.hkai.prov) } : s.settings.hkai;
  return {
    state: { ...s, cadreList, settings: { ...s.settings, lists, cadre: only(s.settings.cadre)!, hkai } },
    text: 'Ρυθμίσεις: ' + c.text,
    files: [],
  };
}
/** Handler of the command `setHkCols`: the unit's own ΗΚΑΙ columns. */
export function handleSetHkCols(s: AppState, c: CommandOf<'setHkCols'>): Result {
  const r = applyHkCols(s, c.cols, HK(), { info: c.info, heads: c.heads });
  return { state: r.state, text: r.text, files: [] };
}
/** Handler of the command `printed`. */
export function handlePrinted(s: AppState, c: CommandOf<'printed'>): Result {
  return {
    state: { ...s, printed: { ...s.printed, [c.date]: c.at } },
    // the folder is named only when the caller knows it (an older caller gives none)
    text: 'Βγήκε ' + c.files.join(', ') + (c.dir ? ' · Φάκελος: ' + dirTail(c.dir) : ''),
    files: c.files,
    undoable: false,
  };
}
