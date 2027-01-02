// Readers and small writers of Settings: duty start, rooms and platoons, «ΗΚΑΙ» sections, duty forms (phases).
//
// Purpose: `dutyStartOf`, `roomCfg`/`platoonsOf`/`unitOf`, `hkOn`, and the phase (duty form) selectors `blocksOf`,
//   `phaseBase`, `phaseName`, `phaseList`, `lyOff`, `frouraFile`, `phaseBlocks`, `everyBlock`, `withBlocks`.
// Does NOT: define Settings (settings.ts), migrate it (migrate.ts) or compute post codes (codes.ts).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: every function here takes a Settings, so it must sit above settings.ts; the types they need sit below it.
// Covering tests: test/own-phases.test.ts, test/units.test.ts, test/shifts.test.ts, test/hkai.test.ts.
import { DEFAULT_DUTY_START, okT } from './shifts';
import type { BasePhase, BlockDef, Phase } from './duty';
import { PHASE_NAME } from './duty';
import type { HkSection } from './hkaiSettings';
import { HK_DEFAULT_OFF } from './hkaiSettings';
import type { Person } from './person';
import type { RoomSettings } from './rooms';
import { DEFAULT_ROOMS, makePlatoons, platoonShort } from './rooms';
import type { Platoon } from './rooms';
import type { Settings } from './settings';
import type { ISODate } from '../lib/dates';
import { splitLy } from './splitLy';

/** When the duty cycle starts (HH:MM): Settings.dutyStart if valid, otherwise 14:00. */
export const dutyStartOf = (st?: Pick<Settings, 'dutyStart'> | null) =>
  okT(st?.dutyStart) ? st!.dutyStart! : DEFAULT_DUTY_START;
/** Room settings, or the default 8 rooms / 4 per platoon. */
export const roomCfg = (st?: Pick<Settings, 'rooms'> | null): RoomSettings => st?.rooms || DEFAULT_ROOMS;
/** The platoons: the user's own list, otherwise built from the two numbers. */
export const platoonsOf = (st?: Pick<Settings, 'rooms'> | null): Platoon[] => {
  const c = roomCfg(st);
  return c.platoons || makePlatoons(c.n, c.per);
};
/** Short platoon name of a person's room; a room that belongs to no platoon → «—». */
export const unitOf = (p: Pick<Person, 'room'>, st?: Pick<Settings, 'rooms'> | null) => {
  if (p.room == null) return '—';
  const u = platoonsOf(st).find((x) => x.rooms.includes(p.room!));
  return u ? platoonShort(u.name) : '—';
};
// The user's own duty form with this id (none for the built-in ΣΒΕΝ and ΣΠΕΝ)
const ownPhase = (st: Settings, ph: Phase) =>
  ph === 'sven' || ph === 'spen' ? undefined : (st.phases || []).find((x) => x.id === ph);
/** The duty blocks of a form (default: the form in force); Λ/Υ and Δ/Υ as two blocks (`splitLy`). */
export const blocksOf = (settings: Settings, phase: Phase = settings.phase): BlockDef[] =>
  splitLy(phase === 'spen' ? settings.blocksSpen : ownPhase(settings, phase)?.blocks || settings.blocks);
/** Which built-in form it is written with (ΣΒΕΝ or ΣΠΕΝ): for the template, the cells, the signatures. */
export const phaseBase = (st: Settings, ph: Phase = st.phase): BasePhase =>
  ph === 'spen' ? 'spen' : ownPhase(st, ph)?.base || 'sven';
// @decision Michael 13/11: in unit mode the duty form is called «ΦΡΟΥΡΑ» (the ΣΠΕΝ one, no ΣΒΕΝ/ΣΠΕΝ); ΣΒΕΝ stays only
// if it is already the active form.
const UNIT_FROURA = 'ΦΡΟΥΡΑ';
/** Screen and file name of a duty form. */
export const phaseName = (st: Settings, ph: Phase = st.phase): string =>
  ph === 'sven' || ph === 'spen'
    ? st.mode === 'unit' && ph === 'spen'
      ? UNIT_FROURA
      : PHASE_NAME[ph]
    : ownPhase(st, ph)?.name || PHASE_NAME.sven;
/**
 * All duty forms in order: ΣΒΕΝ (not in unit mode unless active), ΣΠΕΝ, the user's own.
 * Deleted forms (PhaseDef.gone) and hidden ones (settings.phasesOff, «Κρύψε» ΣΒΕΝ/ΣΠΕΝ) are left out, except the one
 * in force; with `all` = true every form shows (to copy one as the base of a new form).
 * @decision Michael 1/12: delete own forms, hide ΣΒΕΝ/ΣΠΕΝ.
 * @see test/delete-service.test.ts
 */
export const phaseList = (
  st: Settings,
  all = false,
): { id: Phase; name: string; base: BasePhase; custom: boolean }[] => {
  const off = (id: Phase) => !all && id !== st.phase && !!st.phasesOff?.includes(id as BasePhase);
  return [
    ...((st.mode === 'unit' && st.phase !== 'sven') || off('sven')
      ? []
      : [{ id: 'sven' as Phase, name: PHASE_NAME.sven, base: 'sven' as BasePhase, custom: false }]),
    ...(off('spen') ? [] : [{ id: 'spen', name: phaseName(st, 'spen'), base: 'spen' as BasePhase, custom: false }]),
    ...(st.phases || []).filter((x) => !x.gone).map((x) => ({ id: x.id, name: x.name, base: x.base, custom: true })),
  ];
};
/**
 * Is the Λ/Υ or Δ/Υ (`k` = 'ly' | 'dy') inactive or deleted in the form, or (with a `day`) out of its dates? Then it is not
 * in the «ΗΚΑΙ» (back page), not in the ΦΡΟΥΡΑ and gets no permanent person.
 */
export function lyOff(st: Settings, k: string, phase: Phase = st.phase || 'sven', day?: ISODate): boolean {
  const root = k === 'ly' ? 'ly1' : 'dy1';
  const own = (blocksOf(st, phase) || []).filter((b) => b.kind === 'ly' && (b.of || b.id) === root);
  return (
    own.length > 0 && !own.some((b) => !b.hidden && b.posts.some((p) => !p.hidden) && (!day || blockOn(b, day)))
  );
}
/** Start of the Excel file name: «ΦΡΟΥΡΑ », «ΦΡΟΥΡΑ ΣΠΕΝ », «ΦΡΟΥΡΑ ΑΣΚΗΣΗ »; unit mode: plain «ΦΡΟΥΡΑ », never twice. */
export const frouraFile = (st: Settings, ph: Phase = st.phase || 'sven') =>
  'ΦΡΟΥΡΑ ' + (ph === 'sven' || (st.mode === 'unit' && ph === 'spen') ? '' : phaseName(st, ph) + ' ');
/** The duties of every form (ΣΒΕΝ, ΣΠΕΝ, own), for whatever looks at all forms together (codes, history, columns). */
export const phaseBlocks = (st: Settings): [Phase, BlockDef[]][] => [
  ['sven', splitLy(st.blocks || [])],
  ['spen', splitLy(st.blocksSpen || [])],
  ...(st.phases || []).map((x) => [x.id, splitLy(x.blocks || [])] as [Phase, BlockDef[]]),
];
/** Every block of every form, flat. */
export const everyBlock = (st: Settings): BlockDef[] => phaseBlocks(st).flatMap(([, b]) => b);
/**
 * Is the duty in force on `day`? Without from/to: always.
 * @decision Michael 1/12: «Πότε ισχύει: Από–έως».
 * @see test/service-dates.test.ts
 */
export const blockOn = (b: Pick<BlockDef, 'from' | 'to'>, day: ISODate): boolean =>
  (!b.from || day >= b.from) && (!b.to || day <= b.to);
// Cache keyed by the settings object, like the post lists (core/duty/posts.ts).
const rootIdx = new WeakMap<Settings, Map<string, string>>();
const NO_ROOTS = new Map<string, string>();
/** New versions of duties (BlockDef.of): id of the copy → id of the first. Empty when there is none (the usual case). */
export function blockRoots(st: Settings): Map<string, string> {
  let m = rootIdx.get(st);
  if (m) return m;
  for (const b of everyBlock(st))
    if (b.of) {
      if (!m) m = new Map();
      m.set(b.id, b.of);
    }
  m = m || NO_ROOTS;
  rootIdx.set(st, m);
  return m;
}
/** The id of the first duty of a version (itself when it is not a copy): counts and columns go by it. */
export const rootOf = (st: Settings, id: string): string => blockRoots(st).get(id) ?? id;
/** The settings with new duties in one form. */
export function withBlocks(st: Settings, ph: Phase, list: BlockDef[]): Settings {
  if (ph === 'spen') return { ...st, blocksSpen: list };
  if (ph === 'sven' || !ownPhase(st, ph)) return { ...st, blocks: list };
  return { ...st, phases: (st.phases || []).map((x) => (x.id === ph ? { ...x, blocks: list } : x)) };
}
/** Is a «ΗΚΑΙ» section on? Sections off by default need hkai.on, the others are on unless in hkai.off. */
export const hkOn = (st: Settings, k: HkSection) =>
  HK_DEFAULT_OFF.includes(k) ? (st.hkai?.on || []).includes(k) : !(st.hkai?.off || []).includes(k);
