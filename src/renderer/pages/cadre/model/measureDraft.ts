// The draft of the dialog «Νέο ευεργετικό μέτρο» (B14): the fields as the user sees them, and the measure they make.
//
// Purpose: `MeasureDraft`, `draftOf` (from a measure or the empty one), `measureOfDraft` (the command part, or null) and
//   `draftProblem` (why «Αποθήκευση» is closed).
// Does NOT: draw anything or save (ui/MeasureDialog.tsx and useMeasures.ts do).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12): the checks are pure and have a test; a number stays text
//   until it is saved.
// Covering test: test/pa4-measures-view.test.ts.
import type { MeasureIn } from '../../../../core/commands/measureCmds';
import {
  MEASURE_MONTHS_MAX,
  MEASURE_NAME_MAX,
  MEASURE_WARN,
  MEASURE_WARN_MAX,
} from '../../../../core/cadre/measureRead';
import type { Measure, MeasureLength, MeasureStops } from '../../../../core/model/measures';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The draft. `except`, `ends`, `dows` are the tick boxes of the parts that need a choice. */
export interface MeasureDraft {
  id?: string;
  name: string;
  all: boolean;
  except: boolean;
  exceptSvc: string[];
  h24: boolean;
  ends: boolean;
  endsAt: string;
  dows: boolean;
  days: number[];
  holidays: boolean;
  night: boolean;
  nightMaxOn: boolean;
  nightMax: string;
  pairNight: boolean;
  len: MeasureLength['t'];
  months: string;
  warn: string;
  ask: boolean;
  hidden: boolean;
}

/** The draft of a new measure (nothing ticked, no end, 14 days of warning). */
export const EMPTY_DRAFT: MeasureDraft = {
  name: '',
  all: false,
  except: false,
  exceptSvc: [],
  h24: false,
  ends: false,
  endsAt: '22:00',
  dows: false,
  days: [],
  holidays: false,
  night: false,
  nightMaxOn: false,
  nightMax: '2',
  pairNight: false,
  len: 'none',
  months: '6',
  warn: String(MEASURE_WARN),
  ask: false,
  hidden: false,
};

/** The draft a saved measure opens with (no measure = a new one). */
export function draftOf(m?: Measure): MeasureDraft {
  if (!m) return EMPTY_DRAFT;
  const s = m.stops;
  return {
    id: m.id,
    name: m.name,
    all: !!s.all,
    except: !!s.except,
    exceptSvc: s.except || [],
    h24: !!s.h24,
    ends: !!s.endsAfter,
    endsAt: s.endsAfter || EMPTY_DRAFT.endsAt,
    dows: !!s.dows,
    days: s.dows || [],
    holidays: !!s.holidays,
    night: !!s.night,
    nightMaxOn: !!s.nightMax,
    nightMax: String(s.nightMax ?? EMPTY_DRAFT.nightMax),
    pairNight: !!s.pairNight,
    len: m.length.t,
    months: m.length.t === 'months' ? String(m.length.n) : EMPTY_DRAFT.months,
    warn: String(m.warn ?? MEASURE_WARN),
    ask: !!m.ask,
    hidden: !!m.hidden,
  };
}

const whole = (v: string): number => (v.trim() === '' ? Number.NaN : Number(v));
/** A valid number of night duties a month. */
const nights = (v: string): boolean => Number.isInteger(whole(v)) && whole(v) >= 1 && whole(v) <= 31;

/** What the ticked boxes stop; null when nothing valid is ticked. */
export function stopsOfDraft(d: MeasureDraft): MeasureStops | null {
  const st: MeasureStops = {
    ...(d.all ? { all: true as const } : {}),
    ...(d.except && d.exceptSvc.length ? { except: d.exceptSvc } : {}),
    ...(d.h24 ? { h24: true as const } : {}),
    ...(d.ends && HHMM.test(d.endsAt) ? { endsAfter: d.endsAt } : {}),
    ...(d.dows && d.days.length ? { dows: [...d.days].sort() } : {}),
    ...(d.holidays ? { holidays: true as const } : {}),
    ...(d.night ? { night: true as const } : {}),
    ...(d.nightMaxOn && nights(d.nightMax) ? { nightMax: whole(d.nightMax) } : {}),
    ...(d.pairNight ? { pairNight: true as const } : {}),
  };
  return Object.keys(st).length ? st : null;
}

/** Why the dialog cannot save yet; '' when it can. */
export function draftProblem(d: MeasureDraft): string {
  if (!d.name.trim()) return 'Γράψε το όνομα του μέτρου';
  if (d.name.trim().length > MEASURE_NAME_MAX) return 'Το όνομα είναι πολύ μεγάλο';
  if (d.except && !d.exceptSvc.length) return 'Διάλεξε τις υπηρεσίες που μένουν ελεύθερες';
  if (d.dows && !d.days.length) return 'Διάλεξε τις μέρες';
  if (d.ends && !HHMM.test(d.endsAt)) return 'Γράψε την ώρα, π.χ. 22:00';
  if (d.nightMaxOn && !nights(d.nightMax)) return 'Γράψε πόσες νυχτερινές τον μήνα';
  if (!stopsOfDraft(d)) return 'Διάλεξε τι σταματά το μέτρο';
  const n = whole(d.months);
  if (d.len === 'months' && !(Number.isInteger(n) && n >= 1 && n <= MEASURE_MONTHS_MAX)) return 'Γράψε πόσοι μήνες';
  const w = whole(d.warn);
  if (d.len !== 'none' && !(Number.isInteger(w) && w >= 0 && w <= MEASURE_WARN_MAX)) return 'Γράψε πόσες μέρες πριν';
  return '';
}

/** The length the draft says. */
export const lengthOfDraft = (d: MeasureDraft): MeasureLength =>
  d.len === 'months' ? { t: 'months', n: Math.max(1, Math.floor(whole(d.months)) || 1) } : { t: d.len };

/** The measure to save, or null while `draftProblem` says something. */
export function measureOfDraft(d: MeasureDraft): MeasureIn | null {
  const stops = stopsOfDraft(d);
  if (draftProblem(d) || !stops) return null;
  return {
    ...(d.id ? { id: d.id } : {}),
    name: d.name.trim(),
    stops,
    length: lengthOfDraft(d),
    ...(d.len !== 'none' ? { warn: whole(d.warn) } : {}),
    ...(d.ask ? { ask: true as const } : {}),
    ...(d.hidden ? { hidden: true as const } : {}),
  };
}
