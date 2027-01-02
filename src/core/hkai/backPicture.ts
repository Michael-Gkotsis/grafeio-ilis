// The text picture of the back page of the ΗΚΑΙ (PC.6c): the lines of one day, part by part, for the screen «Στήσιμο › Πίσω σελίδα».
//
// Purpose: `backPicture` = for each part of the back page (the built-in ones in paper order, then the own parts) the lines the
//   paper gets on day `d`, from the same functions the writers call (`hkaiEgrLines`, `hkOffLine`, `hkOwnLines`…).
// Does NOT: write a paper, measure or wrap. A part that is switched off (or a section the unit closed) is not in the picture.
// Owner layer: core/hkai (pure). Why: the user sees what the paper will say before he saves; the screen draws it after the first paint.
// Covering test: test/pc6c-parts-core.test.ts.
import { hkaiVehLines } from '../assets/vehicleLines';
import { hkOffLine } from '../cadre/hkOff';
import { dutyNcos } from '../cadre/dutyNcos';
import { seatMap } from '../duty/indexes';
import { postBy } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { organPerson } from '../forms/textWords';
import type { ISODate } from '../lib/dates';
import { hkOn } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import {
  hkOrgans,
  hkaiAdikLines,
  hkaiDiaLines,
  hkaiEgrLines,
  hkaiLeaveLines,
  hkaiReqLines,
  lineText,
  type Line,
} from './hkaiText';
import { hkPunLines } from './hkaiCadreChanges';
import { hkOwnLine } from './hkOwnParts';

/** One part of the picture: the id of the row (`BACK_ROWS` or an own part), its title and the lines of the day. */
export interface PicPart {
  id: string;
  title: string;
  lines: string[];
  /** An own part: on the paper its line is inside «6. ΛΟΙΠΑ», so the picture draws it right below that part. */
  own?: true;
}

const texts = (ls: Line[]): string[] => ls.map(lineText);

/** The built-in parts of the back page: [id, title, lines of the day]. */
function builtIn(s: AppState, d: ISODate): [string, string, string[]][] {
  const g = dayGuards(s, d) || {};
  const kinds = Object.keys(g).map((k) => postBy(s, k)?.kind);
  const night = kinds.filter((k) => k === 'th' || k === 'sk' || k === 'op').length;
  const day24 = kinds.filter((k) => k && k !== 'th' && k !== 'sk' && k !== 'op').length;
  const og = hkOrgans(s, d);
  const byId = seatMap(s);
  const organ = (id: number | undefined, tag: string): string[] => {
    const p = id != null ? byId.get(id) : undefined;
    return p ? [tag + ': ' + organPerson(p)] : [];
  };
  const tx = s.hkaiManual?.[d]?.text || {};
  const veh = hkaiVehLines(s, d).map((v) =>
    [v.type, v.prov != null ? 'προβλ. ' + v.prov : '', v.kin != null ? 'κίνηση ' + v.kin : '']
      .filter(Boolean)
      .join(' · '),
  );
  const acc = ['accT', 'accP', 'accM'].map((k) => tx[k]?.trim() || '').filter(Boolean);
  const loi = [...texts(hkaiAdikLines(s, d)), ...(tx.loi?.trim() ? [tx.loi.trim()] : [])];
  return [
    ['egr', '1. ΕΓΓΡΑΦΕΣ', texts(hkaiEgrLines(s, d))],
    ['dia', '2. ΔΙΑΓΡΑΦΕΣ', texts(hkaiDiaLines(s, d))],
    ['lv', '3. ΑΔΕΙΕΣ', texts(hkaiLeaveLines(s, d))],
    ['pun', '4. ΠΟΙΝΕΣ', texts(hkPunLines(s, d))],
    ['req', '5. ΑΙΤΗΣΕΙΣ', texts(hkaiReqLines(s, d))],
    ['loi', '6. ΛΟΙΠΑ', loi],
    ['off', 'ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ', [hkOffLine(s, d)].filter(Boolean)],
    ['nco', 'ΥΠΑΞΙΩΜΑΤΙΚΟΙ', [...organ(og.ly, 'Λ/Υ'), ...organ(og.dy, 'Δ/Υ'), dutyNcos(s, d)].filter(Boolean)],
    ['veh', 'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ', veh],
    ['acc', 'ΑΤΥΧΗΜΑΤΑ', acc],
    ['grd', 'ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ', night + day24 ? ['Νυκτοφρουρές ' + night + ' · 24ωρες ' + day24] : []],
  ];
}

/**
 * The parts of the back page for day `d`, in paper order, then the own parts that are on. A closed section (vehicles, accidents,
 * guards, leaves) is left out.
 */
export function backPicture(s: AppState, d: ISODate): PicPart[] {
  const closed = (id: string): boolean =>
    (id === 'lv' || id === 'veh' || id === 'acc' || id === 'grd') && !hkOn(s.settings, id);
  const own = (s.settings.hkai?.parts || [])
    .filter((p) => p.on !== false)
    .map((p): PicPart => ({ id: p.id, title: p.title, lines: [hkOwnLine(s, d, p)].filter(Boolean), own: true }));
  // why: the writers put the own lines in the cell of «6. ΛΟΙΠΑ», so they follow it here too
  return builtIn(s, d)
    .filter(([id]) => !closed(id))
    .flatMap(([id, title, lines]): PicPart[] => [{ id, title, lines }, ...(id === 'loi' ? own : [])]);
}
