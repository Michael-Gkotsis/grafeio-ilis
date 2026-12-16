// The draft of the wizard «Οδηγός υπηρεσιών» (PB.3a, mockups A16-A21) and its pure rules.
//
// Purpose: the stages, the choice of the set (`SetChoice`), the services made so far (`Entry`), why a stage cannot go on
//   (`setProblem`, `finishProblem`), the words of the list at the left (`entryLine`), and the ONE command `addServices`
//   (`finishCommand`) that the end of the wizard sends.
// Does NOT: render, hold state (`useWizard` does) or know how a service is edited (the editor given by the page does).
// Owner layer: renderer/features/svc-wizard. Why: PB.3a. Nothing is saved before the end of the wizard.
// Left out (later PRs): the mix «x ένοπλοι / y άοπλοι, αυστηρά / χαλαρά» (PD.1) and the place of a new service on the ΦΡΟΥΡΑ of
//   the app (PC.4, a paper change). «Από αύριο αντί για …»: the set in force has no date (`setPhase` changes every day), so
//   only «Μόνο φτιάξε το»; the user picks the set in the Θέσεις.
// Covering test: test/pb3-svc-wizard.test.ts.
import type { AddServicesCmd, ServiceIn } from '../../../../core/commands/blockCmds';
import { phaseNameOk } from '../../../../core/commands/phases';
import type { Phase } from '../../../../core/model/duty';
import type { Settings } from '../../../../core/model/settings';
import { blocksOf, phaseBase, phaseList, phaseName } from '../../../../core/model/settingsAccess';

/** The three stages of the line at the top: key and title. */
export const STAGES = [
  ['set', 'Σετ'],
  ['svc', 'Υπηρεσίες'],
  ['check', 'Έντυπο και έλεγχος'],
] as const;

/** One key of `STAGES`. */
export type StageKey = (typeof STAGES)[number][0];

/** Where the services go (stage 1). `from` is the set that is copied (`how: 'copy'`) or the one the new empty set looks like. */
export interface SetChoice {
  where: 'current' | 'new';
  how: 'empty' | 'copy';
  from: Phase;
  /** The typed name of a new set; the app writes it in capitals (`phaseNameOk`). */
  name: string;
}

/** What the editor of one service tells the wizard (the same shape as `ServiceReport` of features/duty-blocks). */
export interface EditorReport {
  service: ServiceIn | null;
  why: string;
  name: string;
  seats: number;
  armed: boolean;
  hours: string;
  snap: unknown;
  like: unknown;
}

/** A service of the list at the left: a number that never repeats, what the editor said last, and how to open it again. */
export interface Entry {
  id: number;
  report: EditorReport | null;
  /** What the editor starts from: `undefined` = a blank service. */
  start: unknown;
}

/** The set in force and its choice at the start: add to it. */
export function firstChoice(st: Settings): SetChoice {
  const now: Phase = st.phase || 'sven';
  return { where: 'current', how: 'empty', from: now, name: '' };
}

/** The set the choice means (the services of the editors start from its services; a new set copies `from`). */
export function targetOf(c: SetChoice): Phase {
  return c.from;
}

/** The services of a set a person sees: not deleted, not the permanent Λ/Υ-Δ/Υ, not closed. */
export const countOf = (st: Settings, ph: Phase): number =>
  blocksOf(st, ph).filter((b) => !b.gone && b.kind !== 'ly' && !b.hidden).length;

/** The words of the name of the set after the typing (capitals, no «ΦΡΟΥΡΑ »), or `''` when the name is not good yet. */
export function setNameOf(st: Settings, c: SetChoice): string {
  try {
    return phaseNameOk(st, c.name);
  } catch {
    return '';
  }
}

/** Why stage 1 cannot go on (`''` = it can): only a new set has a must, a good name. */
export function setProblem(st: Settings, c: SetChoice): string {
  if (c.where === 'current') return '';
  try {
    phaseNameOk(st, c.name);
    return '';
  } catch (e) {
    return c.name.trim() ? (e as Error).message : 'Λείπει: Όνομα του σετ';
  }
}

/** The name of the set as it will be: «ΣΠΕΝ» for the set in force, or the new name in capitals (`'…'` while it is typed). */
export function setLabel(st: Settings, c: SetChoice): string {
  if (c.where === 'current') return phaseName(st, c.from);
  return setNameOf(st, c) || '…';
}

/** The entries that can be saved, in order. */
export const readyOf = (list: Entry[]): ServiceIn[] =>
  list.flatMap((e) => (e.report?.service ? [e.report.service] : []));

/** An entry with a name or a field that is not complete cannot be left behind; a blank one is dropped without a word. */
const halfDone = (e: Entry): boolean => !!e.report && !e.report.service && !!e.report.name;

/** Why the wizard cannot save (`''` = it can): no service, or one that is not complete. */
export function finishProblem(st: Settings, c: SetChoice, list: Entry[]): string {
  const half = list.find(halfDone);
  if (half) return 'Η υπηρεσία «' + half.report!.name + '» δεν είναι έτοιμη: ' + half.report!.why;
  if (!readyOf(list).length) return 'Φτιάξε τουλάχιστον μία υπηρεσία';
  return setProblem(st, c);
}

/** «ΑΥΔΜ · 1 θέση · ένοπλη»: the line of a service in the list. */
export function entryLine(r: EditorReport): string {
  const seats = r.seats + (r.seats === 1 ? ' θέση' : ' θέσεις');
  return [r.name || 'Νέα υπηρεσία', seats, r.armed ? 'ένοπλη' : 'άοπλη'].join(' · ');
}

/** The ONE command of the end of the wizard. */
export function finishCommand(c: SetChoice, list: Entry[]): AddServicesCmd {
  const services = readyOf(list);
  if (c.where === 'current') return { t: 'addServices', set: { kind: 'current', phase: c.from }, services };
  return { t: 'addServices', set: { kind: 'new', name: c.name, from: c.from, empty: c.how === 'empty' }, services };
}

/** The numbers of the check (stage 3): services, seats, armed and unarmed seats. */
export interface Totals {
  services: number;
  seats: number;
  armed: number;
  unarmed: number;
}

/** The totals of the saved services of the wizard. */
export function totalsOf(list: Entry[]): Totals {
  return list.reduce<Totals>(
    (t, e) => {
      const r = e.report;
      if (!r?.service) return t;
      return {
        services: t.services + 1,
        seats: t.seats + r.seats,
        armed: t.armed + (r.armed ? r.seats : 0),
        unarmed: t.unarmed + (r.armed ? 0 : r.seats),
      };
    },
    { services: 0, seats: 0, armed: 0, unarmed: 0 },
  );
}

const plural = (n: number, one: string, many: string): string => n + ' ' + (n === 1 ? one : many);

/** «3 υπηρεσίες · 10 θέσεις · 8 ένοπλες, 2 άοπλες». */
export function totalsText(t: Totals): string {
  const parts = [plural(t.services, 'υπηρεσία', 'υπηρεσίες'), plural(t.seats, 'θέση', 'θέσεις')];
  if (t.armed) parts.push(plural(t.armed, 'ένοπλη', 'ένοπλες'));
  if (t.unarmed) parts.push(plural(t.unarmed, 'άοπλη', 'άοπλες'));
  return parts.join(' · ');
}

/** The check line of the set: its name, and when it is used. */
export function setText(st: Settings, c: SetChoice): string {
  if (c.where === 'current') return 'ΦΡΟΥΡΑ ' + setLabel(st, c) + ' · το σετ που ισχύει τώρα, μπαίνουν σε αυτό';
  const how = c.how === 'empty' ? 'από την αρχή' : 'όπως το ' + phaseName(st, c.from);
  return 'ΦΡΟΥΡΑ ' + setLabel(st, c) + ' · ' + how + ' · το διαλέγεις στις Θέσεις';
}

/** The form of the unit's Excel the set is written on (`settings.forms` key): ΣΒΕΝ-like sets use `froura`, ΣΠΕΝ-like `frouraSpen`. */
export const formOf = (st: Settings, c: SetChoice): 'froura' | 'frouraSpen' =>
  phaseBase(st, c.from) === 'spen' ? 'frouraSpen' : 'froura';

/** Does the set write on the unit's own services Excel (a file is saved for its form)? Then the map must follow. */
export const ownExcel = (st: Settings, c: SetChoice): boolean => !!st.forms?.[formOf(st, c)]?.file;

/** The sets the user can copy or add to, as `[id, label]`. */
export const setOptions = (st: Settings): [Phase, string][] =>
  phaseList(st, true).map((x) => [x.id, 'ΦΡΟΥΡΑ ' + x.name]);

/** The check sentence of the form (stage 3). */
export function formText(own: boolean): string {
  return own
    ? 'Το Excel της μονάδας σου. Μετά την αποθήκευση ανοίγει ο «Χάρτης…» για να μπουν οι νέες θέσεις στο έντυπο (νέες γραμμές, Πόσες φορές, Για την υπηρεσία).'
    : 'Το έντυπο της εφαρμογής. Κάθε νέα υπηρεσία μπαίνει στη ΦΡΟΥΡΑ σε δικό της πίνακα, κάτω από τα μαγειρεία, όπως στη «Νέα υπηρεσία».';
}
