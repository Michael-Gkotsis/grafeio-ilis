// «Με μια ματιά» and the five sections of the service form (main #531, Michael 3/12): the short texts and which
// section has an error.
//
// Purpose: `glanceOf` (the texts of the badges on top and of each closed section) and `badSections` (the red dot of a
//   section head), as plain functions that a test can call without React.
// Does NOT: render (ui/BlockGlance.tsx, ui/FormSec.tsx) or validate the save (`blockWhy` in view.ts gives the message).
// Owner layer: renderer/features/duty-blocks. Why: port of main #531 (renderer/blockForm.ts `BlockForm`), split out of
//   the markup.
// Covering test: test/block-form-glance.test.ts.
import { dmy } from '../../../../shared/dates';
import { normTime } from '../../../../shared/hours';
import { HK_A, SVC_KOL_COLS, type HkColDef } from '../../../../shared/ranks';
import type { BlockDef, PostDef } from '../../../../shared/domain';
import { shiftWhy } from '../../../common';
import { needText } from '../../../../core/duty/needRule';
import type { OwnField } from '../../../../core/model/ownField';
import { mixText } from './mix';
import { isFullDay, type BlockF } from './view';

/** The five sections, always in this order; the form opens on «Βασικά». */
export type SecId = 'basic' | 'hours' | 'arms' | 'when' | 'codes';

/** «ίδια άτομα 7 μέρες · αλλαγή 10:00». */
const stayTxt = (f: BlockF) =>
  'ίδια άτομα ' + f.stayDays + ' μέρες' + (normTime(f.stayAt) ? ' · αλλαγή ' + normTime(f.stayAt) : '');

/** The ΗΚΑΙ column: its full name (base or own) and whether it counts the people as absent (outside the camp). */
function colOf(f: BlockF, own: HkColDef[]): { txt: string; away: boolean } {
  if (!f.hkCol) return { txt: 'ΗΚΑΙ: εντός στρατοπέδου', away: false };
  const col =
    [...SVC_KOL_COLS, ...HK_A].find((x) => x[0] === f.hkCol)?.[2] ||
    own.find((x) => x.key === f.hkCol)?.name ||
    f.hkCol;
  const away = HK_A.some((x) => x[0] === f.hkCol) || own.some((x) => x.key === f.hkCol && x.grp === 'abs');
  return { txt: 'ΗΚΑΙ: ' + col + (away ? ' (εκτός στρατοπέδου)' : ''), away };
}

/** «Όλη μέρα», «24ωρη» (the whole duty day), the fixed hours, «Ίδιες ώρες» while none is typed, or the shifts. */
function hoursTxt(f: BlockF): string {
  if (f.mode === 'day') return 'Όλη μέρα';
  if (isFullDay(f)) return '24ωρη';
  if (f.mode === 'fixed') return [...new Set(f.hrs.slice(0, f.nums).filter(Boolean))].join(' · ') || 'Ίδιες ώρες';
  return f.sh.own ? 'Βάρδιες (δικές σου)' : 'Βάρδιες κάθε ' + Math.round(((+f.sh.every || 0) / 60) * 10) / 10 + ' ώρες';
}

/** «Ένοπλη, όπλο της θέσης, 2 άοπλες θέσεις», «Αυστηρά άοπλη» or «Άοπλη». */
function armsTxt(f: BlockF, shown: PostDef[], weapons: boolean): string {
  if (!f.armed) return f.only ? 'Αυστηρά άοπλη' : 'Άοπλη';
  // PD.1: a mix says both kinds («2 ένοπλες αυστηρά, 1 άοπλη χαλαρά»); a plain armed duty keeps its old words
  const mix = mixText(
    f,
    shown.map((x) => x.k),
  );
  return (mix || 'Ένοπλη' + (f.loose ? ' χαλαρά' : '')) + (weapons && f.weapon === 'post' ? ', όπλο της θέσης' : '');
}

/** The texts of «Με μια ματιά» and of the closed sections. */
export interface Glance {
  /** «6 θέσεις (3 × 2)». */
  seats: string;
  arms: string;
  /** «Δίπλωμα: Γ ή Δ · αυστηρά», only when the service asks for a value of an own field. */
  need?: string;
  hours: string;
  /** The ΗΚΑΙ column text and whether it is an absent column (a warn badge). */
  col: string;
  away: boolean;
  /** «Πάντα» or «Από 01/12/2026 έως …», then «· ίδια άτομα …»; '' for a new service (no such section). */
  when: string;
  /** The line of the closed «Βασικά»: name, seats, who, active. */
  basic: string;
  /** The line of the closed «ΗΚΑΙ και κωδικοί»: the column and, when editing, the codes. */
  codes: string;
  /** The «ίδια άτομα» badge text, '' when off or for a new service. */
  stay: string;
}

/** Which of the closed functions the texts may name; all open when not given. */
export interface GlanceShows {
  hkai: boolean;
  weapons: boolean;
}

/**
 * The short texts of the form as it is now (before the save).
 * @param shown - the posts of the reshaped block (their codes when the field is empty)
 * @param own - the user's own ΗΚΑΙ columns (Michael 17/11)
 * @decision Michael 3/12 (main #531): «Με μια ματιά» on top, five sections, one open at a time.
 * @see test/block-form-glance.test.ts
 */
export function glanceOf(
  f: BlockF,
  b: BlockDef | undefined,
  shown: PostDef[],
  own: HkColDef[],
  shows: GlanceShows = { hkai: true, weapons: true },
  ownFields?: OwnField[],
): Glance {
  const total = f.nums * f.per;
  const seats = total + (total === 1 ? ' θέση' : ' θέσεις') + ' (' + f.nums + (f.per > 1 ? ' × ' + f.per : '') + ')';
  const at = colOf(f, own);
  const col = shows.hkai ? at.txt : '';
  const away = shows.hkai && at.away;
  const dates =
    f.when === 'dates' ? 'Από ' + (f.from ? dmy(f.from) : '…') + ' έως ' + (f.to ? dmy(f.to) : '…') : 'Πάντα';
  return {
    seats,
    arms: armsTxt(f, shown, shows.weapons),
    ...(f.need.length
      ? { need: needText({ ownFields }, { list: f.need, ...(f.needLoose ? { loose: true as const } : {}) }) }
      : {}),
    hours: hoursTxt(f),
    col,
    away,
    when: b ? dates + (f.stay ? ' · ' + stayTxt(f) : '') : '',
    basic:
      (f.name.trim() || 'χωρίς όνομα') +
      ' · ' +
      seats +
      ' · ' +
      (f.who === 'cadre' ? 'μόνο στελέχη' : 'στρατιώτες') +
      ' · ' +
      (f.active ? 'ενεργή' : 'ανενεργή'),
    codes: [col, b ? 'κωδικοί ' + shown.map((x) => f.codes[x.k] || x.code || '?').join(', ') : '']
      .filter(Boolean)
      .join(' · '),
    stay: b && f.stay ? stayTxt(f) : '',
  };
}

/**
 * Which section has an error (a red dot on its head), with the same rules as `blockWhy`.
 * @param codeErrs - the code errors of this service as they would be after the save
 * @see test/block-form-glance.test.ts
 */
export function badSections(f: BlockF, codeErrs: string[]): Record<SecId, boolean> {
  const dates = f.when === 'dates' && ((!f.from && !f.to) || (!!f.from && !!f.to && f.from > f.to));
  return {
    basic: !f.name.trim() || (f.who === 'cadre' && !f.cadreGroup),
    hours: f.mode === 'shift' && !!shiftWhy(f.sh),
    arms: false,
    when: dates || (f.stay && (!f.stayFrom || normTime(f.stayAt) == null)),
    codes: codeErrs.length > 0,
  };
}
