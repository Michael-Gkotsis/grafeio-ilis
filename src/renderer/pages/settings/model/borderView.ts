// «Παραμεθόριος» and «Μέρες που δεν μετρούν ως θητεία»: the words and the commands of the card (G1 + G2 part 2, mockup 3).
//
// Purpose: `borderHelp` (the sentence under the switch, with the days of the ΤΑΠ rule), `borderCmd` (ONE `setSettings` of
//   `border`, undefined when «Όχι»), `tapRemindCmd` (the switch «Υπενθύμιση ΤΑΠ»), `NOT_SERVICE_CHOICES`, `isNotService`, `notServiceCmd` (ONE `setSettings` of `notService`).
// Does NOT: draw anything (ui/sections/BorderCard.tsx) or count a day (core/leaves).
// Owner layer: renderer/pages/settings (pure, tested).
// Why: the card is only markup; the words and the rules are here so a test can read them.
// @decision Michael 17/12 (plan «Άδειες και απόλυση», Q1): one switch for the unit, a tick for the men who live there.
// Covering test: test/leave-rules-ui.test.ts.
import type { Command } from '../../../../core/commands/types';
import type { ISODate } from '../../../../core/lib/dates';
import { DEFAULT_NOT_SERVICE, notServiceTypes, ruleOf, TAP_KEY } from '../../../../core/leaves/rules';
import type { Settings } from '../../../../core/model/settings';
import type { TypeKey } from '../../../../core/model/status';

/** The three states that can stop the service clock, in the words of the card. */
export const NOT_SERVICE_CHOICES: readonly { type: TypeKey; label: string }[] = [
  { type: 'LIP', label: 'Λιποταξία' },
  { type: 'ADK', label: 'Αδικαιολόγητη απουσία' },
  { type: 'AGN', label: 'Σε άγνοια' },
];

/** The line under «Παραμεθόριος»: what changes for the men (the days come from the rule of ΤΑΠ). */
export function borderHelp(s: Pick<Settings, 'lists' | 'leaveRules' | 'border'>): string {
  const e = ruleOf(s, TAP_KEY).earn;
  const taps =
    e.k === 'border'
      ? 'Οι στρατιώτες παίρνουν ΤΑΠ: ' + e.days + (e.days === 1 ? ' μέρα' : ' μέρες') + ' για κάθε πλήρη μήνα. '
      : '';
  return taps + 'Θητεία νέων: 8 μήνες.';
}

/** ONE `setSettings` of `border`: «Ναι» from `from`, «Όχι» removes it. */
export const borderCmd = (on: boolean, from: ISODate): Command => ({
  t: 'setSettings',
  settings: { border: on ? { from } : undefined },
  text: on ? 'Παραμεθόριος: ναι, από ' + from : 'Παραμεθόριος: όχι',
});

/** Does this state not count as service in this unit? */
export const isNotService = (s: Pick<Settings, 'notService'>, type: TypeKey): boolean =>
  notServiceTypes(s).includes(type);

/** ONE `setSettings` of `notService`; the list of the app (the three states) is stored as no key. */
export function notServiceCmd(s: Pick<Settings, 'notService'>, type: TypeKey, on: boolean): Command {
  const now = notServiceTypes(s).filter((t) => t !== type);
  const next = NOT_SERVICE_CHOICES.map((c) => c.type).filter((t) => (t === type ? on : now.includes(t)));
  const isDefault = next.length === DEFAULT_NOT_SERVICE.length && DEFAULT_NOT_SERVICE.every((t) => next.includes(t));
  return {
    t: 'setSettings',
    settings: { notService: isDefault ? undefined : next },
    text: 'μέρες που δεν μετρούν ως θητεία: ' + (next.length ? next.join(', ') : 'καμία'),
  };
}

/** ONE `setSettings` of `tapRemind` (G1 part 4): «Ναι» is the default and stores no key. */
export const tapRemindCmd = (on: boolean): Command => ({
  t: 'setSettings',
  settings: { tapRemind: on ? undefined : false },
  text: 'Υπενθύμιση ΤΑΠ: ' + (on ? 'ναι' : 'όχι'),
});
