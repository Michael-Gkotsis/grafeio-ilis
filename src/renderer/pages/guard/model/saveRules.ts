// «Αποθήκευση» of the rules dialog: the cycle start, the rules and the week table, one command after the other.
// Purpose: `saveRules`, the async action the dialog calls; it stops at the first command that does not go through.
// Does NOT: hold state (model/useRulesDialog.ts) or decide what is valid (the button is disabled when an hour is wrong).
// Owner layer: renderer/pages/guard. Why: split from useRulesDialog to keep it under 80 lines (Phase 6); the commands,
//   their order and their arguments are the old ones: setSettings (only if the start changed), setRules, setWeekRules.
// Covering test: test/ux-names.test.ts, test/guard-page-view.test.ts.
import { dutyStartOf, type Settings } from '../../../../shared/domain';
import { normTime } from '../../../../shared/hours';
import { RULE_TXT } from '../../../../shared/rulesText';
import { shownRules } from '../../../shared/lib/dutyShows';
import type { useStore } from '../../../shared/model';
import type { useToast } from '../../../shared/ui';
import { rulesToSave, weekToSave, type RulesDraft } from './rulesView';
import { savedText } from './savedText';
import type { WeekDraft } from './weekRules';

/** What {@link saveRules} needs from the dialog. */
export interface SaveRulesArgs {
  run: ReturnType<typeof useStore>['run'];
  toast: ReturnType<typeof useToast>;
  /** The settings of the unit. */
  st: Settings;
  /** The draft of the rules. */
  r: RulesDraft;
  /** The typed start of the duty cycle (`HH:MM` after `normTime`). */
  ds: string;
  /** The typed week table. */
  wk: WeekDraft;
  /** The weights of the services the user changed (first version's id → weight). */
  weights?: Record<string, number>;
  /** Closes the dialog after a successful save. */
  onClose: () => void;
  /** The values the dialog opened with; the message names only what changed from them (P-018). */
  init?: { r: RulesDraft; ds: string; wk: WeekDraft };
}

/**
 * Builds the «Αποθήκευση» action.
 * @returns an async function that saves all three parts, closes the dialog and toasts the rules text
 */
export const saveRules =
  ({ run, toast, st, r, ds, wk, weights, onClose, init }: SaveRulesArgs) =>
  async () => {
    const nr = rulesToSave(r);
    const nds = normTime(ds)!;
    if (
      nds !== dutyStartOf(st) &&
      !(await run(
        { t: 'setSettings', settings: { dutyStart: nds }, text: 'ο κύκλος των υπηρεσιών ξεκινά στις ' + nds },
        false,
      ))
    )
      return;
    const said = RULE_TXT(shownRules(nr, st), st);
    // the switch of the weights is not in `RULE_TXT`: the history says it in words
    const turned = init && !!init.r.weigh !== !!r.weigh;
    const order = turned ? (r.weigh ? 'η σειρά μετρά τις βαριές υπηρεσίες' : 'η σειρά δεν μετρά τις βαριές υπηρεσίες') : '';
    const text = [said, order].filter(Boolean).join(' · ');
    if (!(await run({ t: 'setRules', rules: nr, text, ...(weights && { weights }) }, false))) return;
    if (!(await run({ t: 'setWeekRules', week: weekToSave(wk) }, false))) return;
    onClose();
    toast({ text: savedText(init, { r, ds: nds, wk }, said, !!weights) });
  };
