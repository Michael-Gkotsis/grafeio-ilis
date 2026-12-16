// The words and numbers of «Η εικόνα της Ίλης» that are not a rule: the line of the strip, the badges, the fields of a rule.
//
// Purpose: pure `STATE_RULES`, `RULE_TITLE`, `RULE_FIELDS` (the numbers the user can change for a rule), `ruleWords` (the
//   rule as one sentence with its numbers), `stripLine`, `toneBadge`, `limitInputs` (the followed measures with a limit and
//   the value of their card), `STRIP_MAX`.
// Does NOT: ask the worker (useFindings.ts), write a rule (ruleEdit.ts) or draw (ui/).
// Owner layer: renderer/pages/analyses. Why: every sentence of the strip and of the rule panel is testable without a render;
//   the rule sentence is built from the numbers in force, so the panel changes as the user types.
// Covering test: test/analyses-findings-screen.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import type { Finding, StateRule } from '../../../../core/analytics/findingTypes';
import type { LimitInput } from '../../../../core/analytics/findingsMore';
import { RULE_MAX, type RuleId, type RuleSet } from '../../../../core/analytics/ruleDefs';
import type { DayRange } from '../../../../core/analytics/types';
import { UNIT } from '../../../../shared/unit';
import { unitMark } from './measureView';

/** The rules the worker runs (the others are made from the numbers the home already has). */
export const STATE_RULES: StateRule[] = ['emptyTomorrow', 'roomMean', 'noDuty'];
/** The most findings on the strip. */
export const STRIP_MAX = 3;

/** The title of a rule. */
export const RULE_TITLE: Record<RuleId, string> = {
  emptyTomorrow: 'Κενές θέσεις αύριο',
  roomMean: 'Θάλαμος πάνω από τον μέσο όρο',
  measureLimit: 'Δείκτης εκτός ορίου',
  noDuty: 'Στρατιώτες χωρίς υπηρεσία',
  oldOffice: 'Παλιά στοιχεία γραφείου',
};

/** A number the user can type for a rule: `before` and `after` are the words around the box. */
export interface RuleField {
  key: 'num' | 'days';
  before: string;
  after: string;
  /** The word after the box when the number is 1 («κενή θέση», not «κενές θέσεις»). */
  one?: string;
  min: number;
}
/** The numbers of each rule (`measureLimit` has none: the limit is the one of the measure). */
export const RULE_FIELDS: Record<RuleId, RuleField[]> = {
  emptyTomorrow: [
    { key: 'num', before: 'Δείξε όταν αύριο μένουν τουλάχιστον', after: 'κενές θέσεις', one: 'κενή θέση', min: 1 },
  ],
  roomMean: [{ key: 'num', before: 'Δείξε όταν ένας θάλαμος είναι πάνω από τον μέσο όρο κατά', after: '%', min: 1 }],
  measureLimit: [],
  noDuty: [
    { key: 'days', before: 'Δείξε στρατιώτες που δεν έχουν υπηρεσία εδώ και', after: 'μέρες', one: 'μέρα', min: 1 },
    { key: 'num', before: 'όταν είναι τουλάχιστον', after: 'άτομα', one: 'άτομο', min: 1 },
  ],
  oldOffice: [
    {
      key: 'days',
      before: 'Δείξε γραφείο που το τελευταίο πακέτο του είναι παλιότερο από',
      after: 'μέρες',
      one: 'μέρα',
      min: 1,
    },
  ],
};
/** The most a field takes. */
export const FIELD_MAX = RULE_MAX;

/** The rule as one sentence, with the numbers in force. */
export function ruleWords(rule: RuleId, set: RuleSet): string {
  const fields = RULE_FIELDS[rule];
  if (fields.length === 0) return 'Δείξε όταν ένας δείκτης που παρακολουθείς είναι έξω από το όριο που έβαλες.';
  return fields.map((f) => f.before + ' ' + set[f.key] + ' ' + (set[f.key] === 1 && f.one ? f.one : f.after)).join(' ');
}

/** «2 θέλουν προσοχή · 1 να το ξέρεις · 1 κρυμμένο»; '' when there is nothing to say. */
export function stripLine(shown: readonly Finding[], hiddenCount: number): string {
  const bad = shown.filter((f) => f.tone === 'bad').length;
  const rest = shown.length - bad;
  return [
    bad ? bad + (bad === 1 ? ' θέλει προσοχή' : ' θέλουν προσοχή') : '',
    rest ? rest + (rest === 1 ? ' να το ξέρεις' : ' να τα ξέρεις') : '',
    hiddenCount ? hiddenCount + (hiddenCount === 1 ? ' κρυμμένο' : ' κρυμμένα') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The word of the badge of a tone. */
export const toneBadge = (t: Finding['tone']): string =>
  t === 'bad' ? '⚠ Προσοχή' : t === 'warn' ? 'Να το ξέρεις' : 'Εντάξει';

/** A followed measure with a limit and the value its card shows (null until the answer comes). */
export interface LimitCard {
  def: MeasureDef;
  value: number | null;
}
/** The inputs of rule `measureLimit`: each followed measure that has a limit and an answer. */
export const limitInputs = (cards: readonly LimitCard[], range: DayRange): LimitInput[] =>
  cards.flatMap(({ def, value }) =>
    def.limit
      ? [{ id: def.id, name: def.name, per: def.per, limit: def.limit, unit: unitMark(def), value, range }]
      : [],
  );

/** «Η εικόνα της Ίλης», «Η εικόνα του Λόχου» or «Η εικόνα της Πυροβολαρχίας»: the unit word of the settings. */
export const pictureTitle = (): string => 'Η εικόνα ' + (UNIT().nom === 'Λόχος' ? 'του ' : 'της ') + UNIT().gen;
