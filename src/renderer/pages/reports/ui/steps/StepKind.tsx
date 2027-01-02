// Έντυπα › form page, step «Ποιους αφορά»: the kind of the form (or of the table the line «Πίνακες της σελίδας» has
// open) in three groups of small choices, each with how many rows it has on the day of the paper: the kinds of list and
// the tables of records (a thing of «Αναλύσεις»). «Κενός πίνακας» is last (not for a file of the user).
// Purpose: `StepKind`.
// Does NOT: change the form (the callback comes from model/useReportPage.ts); the start of a form is `StepStart`.
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step D (plan
//   `designs/entypa-ux-2026-12-05/sxedio.md` section 4.2) added the counts and the new look.
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts, test/reports-flow-frame.test.ts,
//   test/rec-screens.test.ts.
import { offerGroups, thingLabel, type Offer } from '../../../../../core/reports/recOffer';
import type { RecOf } from '../../../../../core/reports/recTypes';
import type { Settings } from '../../../../../core/model/settings';
import type { ThingKey } from '../../../../../core/tableview/types';
import { fnShown, sidesOf } from '../../../../shared/lib/functions';
import { offeredThings } from '../../../../shared/lib/thingsOffered';
import { useStore } from '../../../../shared/model';
import { kindHelp, offeredKinds } from '../../model/repShown';
import { REP_KINDS, type BuildOpts, type RepKind, type RepTpl } from '../../../../../shared/reports';
import type { Mode } from '../../model/draft';
import { ANA_ROWS, ANA_TITLE } from '../../model/anaWords';
import { kindCountText, type CountKind } from '../../model/pickRows';

/** Props of `StepKind`. `counts` = the rows of each kind on the day of the paper (model/stepPick.ts `useKindCounts`). */
export interface StepKindProps {
  /** The kind of the open table now. */
  kind: RepKind;
  setKind: (kind: RepKind) => void;
  /** The open table comes from «Αναλύσεις»: it is a `blank` table of the form, with other words. */
  ana?: boolean;
  mode: Mode | null;
  tpl: RepTpl | null;
  build: BuildOpts | null;
  counts: () => Record<CountKind, number>;
  /** What the open table holds, when it is a table of records. */
  of?: RecOf;
  setThing?: (of: RecOf, many?: boolean) => void;
  /** The office has offices below: «Άτομα» also offers the people of many offices. */
  many?: boolean;
  /** The open table takes its rows from offices. */
  offices?: boolean;
  /** The rows of each thing on the day of the paper (model/recPage.ts `useThingCounts`). */
  thingCounts?: () => Partial<Record<ThingKey, number>>;
}

// what happens to the columns of the form when its kind changes, with examples of open functions only
function colsNote(st: Pick<Settings, 'hide'>): string {
  const gone = sidesOf(st) === 'all' ? ' (π.χ. ΑΣΜ στα στελέχη, εκεί είναι ΑΜ)' : '';
  const basic = fnShown(st, 'guard') ? ' (π.χ. θέση και ώρες στις υπηρεσίες)' : '';
  return 'Οι στήλες που δεν υπάρχουν στο είδος φεύγουν' + gone + ' και μπαίνουν οι βασικές του' + basic + '.';
}

// a kind of list: what one row is stays as its help, out of sight
function kindTile(p: StepKindProps, st: Settings, id: RepKind) {
  const k = REP_KINDS.find((x) => x.id === id)!;
  const help = kindHelp(st, k.id, k.help);
  if (id === 'blank')
    return (
      <button
        key={id}
        type="button"
        className="repkind__tile repkind__tile--small repkind__tile--wide"
        aria-pressed={p.kind === 'blank' && !p.of}
        data-tip={p.ana ? ANA_ROWS : help}
        onClick={() => p.setKind('blank')}
      >
        <b>{p.ana ? ANA_TITLE : k.label}</b>
        <small>{p.ana ? ANA_ROWS : help}</small>
      </button>
    );
  return (
    <button
      key={id}
      type="button"
      className="repkind__tile repkind__tile--small"
      aria-pressed={p.kind === id && !p.of}
      data-tip={help}
      data-n={p.counts()[id as CountKind]}
      onClick={() => p.setKind(id)}
    >
      <b>{k.label}</b>
      <small>{help}</small>
      {/* why: the words are read out; the button itself draws only the number (reportKind.css, data-n) */}
      <em>{kindCountText(id as CountKind, p.counts()[id as CountKind])}</em>
    </button>
  );
}

const thingTile = (p: StepKindProps, of: ThingKey, n: number | undefined) => (
  <button
    key={'x' + of}
    type="button"
    className="repkind__thing"
    aria-pressed={p.of === of}
    onClick={() => p.setThing?.(of, p.offices)}
  >
    <b>{thingLabel(of)}</b>
    <em>{n ?? 0}</em>
  </button>
);

const MANY: readonly [RecOf, string][] = [
  ['soldier', 'Στρατιώτες από πολλά γραφεία'],
  ['cadre', 'Στελέχη από πολλά γραφεία'],
];

// the two lists of people an office with offices below also has
const manyTiles = (p: StepKindProps) =>
  MANY.map(([of, label]) => (
    <button
      key={'many-' + of}
      type="button"
      className="repkind__thing"
      aria-pressed={p.of === of && !!p.offices}
      onClick={() => p.setThing?.(of, true)}
    >
      <b>{label}</b>
    </button>
  ));

/** The choices of «Ποιους αφορά» by group; a file of the user has no «Κενός πίνακας». */
export function StepKind(props: StepKindProps) {
  const { kind, mode, tpl, build, of } = props;
  const { state } = useStore();
  const st = state.settings;
  const app = mode !== 'upload';
  const kinds = offeredKinds(st, of ? undefined : kind)
    .map((k) => k.id)
    .filter((id) => app || id !== 'blank');
  // why: «Στελέχη από πολλά γραφεία» is its own choice, not the thing «Στελέχη»
  const current = of === 'soldier' || (of === 'cadre' && props.offices) ? undefined : of;
  const things = offeredThings(state, current);
  const n = props.thingCounts?.() || {};
  const tile = (x: Offer) => (x.of ? thingTile(props, x.of, n[x.of]) : kindTile(props, st, x.kind));
  return (
    <div className="repkind">
      {offerGroups(kinds, things, current).map((g) => (
        <section key={g.title} aria-label={g.title}>
          <h3 className="repkind__gh">{g.title}</h3>
          <div className="repkind__tiles">
            {g.items.map(tile)}
            {props.many && g.title === 'Άτομα' && manyTiles(props)}
          </div>
        </section>
      ))}
      <p className="note">
        {mode === 'upload'
          ? 'Οι στήλες του «' + (tpl?.name || '') + '» ξαναδιαβάζονται για το είδος που διαλέγεις.'
          : !of && build
              ? colsNote(st)
              : ''}
      </p>
    </div>
  );
}
