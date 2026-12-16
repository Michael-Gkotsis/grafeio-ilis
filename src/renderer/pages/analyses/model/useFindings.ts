// «Η εικόνα της Ίλης»: the findings of the home, asked after the first paint, and the changes of their rules.
//
// Purpose: `useFindings(m, ms)` asks the three state rules ONE AT A TIME through `analysisFindings` (the worker), makes the
//   rule `measureLimit` from the values of the cards the home already has, and (in «Όλη η Μονάδα») the rule `oldOffice` from
//   `orgRows`. It gives the findings in the order of the strip (bad first), those the user hid, and the changes: hide, show
//   again, change a number, tone or on/off (each is ONE `saveDef`, so one undo).
// Does NOT: run a rule (core/analytics, in the worker), draw (ui/) or write in a read-only scope (no change is offered there).
// Owner layer: renderer/pages/analyses. Why: the home must open as fast as before. The queue waits twice the first-picture time
//   (the cards ask first), a macrotask between the rules, and the answers of an older rule setting are dropped (`sig`). The
//   main thread does no engine work: it only joins and sorts a handful of findings.
// Covering test: test/analyses-findings-screen.test.ts.
import { useEffect, useMemo, useState } from 'react';
import type { Finding, StateRule } from '../../../../core/analytics/findingTypes';
import { sortFindings, splitHidden } from '../../../../core/analytics/findingTypes';
import { limitFinding, oldOffices } from '../../../../core/analytics/findingsMore';
import { ruleSet, type RuleDef, type RuleId, type RuleSet } from '../../../../core/analytics/ruleDefs';
import type { UnitSumLine } from '../../../../core/org/unitSum';
import { useStore } from '../../../shared/model';
import { answersOf, factsFrom } from './measureAsk';
import { limitInputs, STATE_RULES } from './findingsView';
import { hideFinding, patchRule, rulesOf, showAllOf, showFinding } from './ruleEdit';
import { FIRST_PIC_MS, runQueue } from './queue';
import type { AnalysisModel } from './useAnalysis';
import type { MeasuresModel } from './useMeasures';

/** What `useFindings()` gives. */
export interface FindingsModel {
  /** Every finding that is not hidden, bad first. */
  shown: Finding[];
  hidden: Finding[];
  /** True until every asked rule has answered. */
  waiting: boolean;
  /** The numbers in force for a rule. */
  set: (rule: RuleId) => RuleSet;
  readOnly: boolean;
  hide: (f: Finding) => Promise<void>;
  show: (f: Finding) => Promise<void>;
  showAll: (rule: RuleId) => Promise<void>;
  change: (
    rule: RuleId,
    patch: Partial<{ on: boolean; num: number; days: number; tone: 'bad' | 'warn' }>,
  ) => Promise<void>;
  /** Puts the rule back to its defaults (the stored entry is deleted). */
  reset: (rule: RuleId) => Promise<void>;
}

/** What the numbers of a rule look like for the queue: a new text asks again, a new hidden list does not. */
const sigOf = (s: RuleSet): string => [s.on, s.num, s.days, s.tone].join(',');
interface Kept {
  sig: string;
  list: Finding[];
}

/** The answers of the three state rules, asked one at a time after the first paint; a new rule setting (`sigs`) asks again. */
function useStateRules(m: AnalysisModel, sigs: string): Partial<Record<StateRule, Kept>> {
  const { state, today } = useStore();
  const [kept, setKept] = useState<Partial<Record<StateRule, Kept>>>({});
  const scope = m.scope;
  useEffect(() => {
    let dead = false;
    setKept({});
    const rulesNow = rulesOf(state.anaDefs ?? []);
    const make = async (rule: StateRule) => {
      const s = ruleSet(rulesNow, rule);
      let list: Finding[] = [];
      try {
        const r = await window.api.analysisFindings(scope, rule, s, today);
        if (r.ok) list = r.findings;
      } catch {
        // a rule that fails says nothing: the strip never shows a guess
      }
      if (!dead) setKept((k) => ({ ...k, [rule]: { sig: sigOf(s), list } }));
    };
    // twice the first-picture wait: the cards ask first, the strip is the cheaper thing to wait for
    const pause = (first: boolean) => new Promise<void>((r) => setTimeout(r, first ? FIRST_PIC_MS * 2 : 0));
    const on = STATE_RULES.filter((r) => ruleSet(rulesNow, r).on);
    if (!m.all) void runQueue(on, { done: () => false, run: make, stopped: () => dead, pause });
    return () => {
      dead = true;
    };
    // the rules are read through `sigs`; the state only gives the numbers when the queue starts
  }, [scope, today, sigs, m.all]);
  return kept;
}

/** «Όλη η Μονάδα»: the offices below with the day of their newest package (null elsewhere, and until `orgRows` answers). */
function useOfficeLines(m: AnalysisModel): UnitSumLine[] | null {
  const { today } = useStore();
  const [lines, setLines] = useState<UnitSumLine[] | null>(null);
  useEffect(() => {
    if (!m.all) return setLines(null);
    let dead = false;
    const go = async () => {
      await new Promise<void>((r) => setTimeout(r, FIRST_PIC_MS * 2));
      try {
        const r = await window.api.orgRows(today);
        if (!dead && r.ok) setLines(r.rows.map((x) => ({ office: x.office, row: x.row, last: x.last })));
      } catch {
        // no offices: no finding
      }
    };
    void go();
    return () => {
      dead = true;
    };
  }, [m.all, today]);
  return lines;
}

/** The findings of the screen for the scope of `m`. */
export function useFindings(m: AnalysisModel, ms: MeasuresModel): FindingsModel {
  const { state, today, run } = useStore();
  const defs = state.anaDefs ?? [];
  const rules: RuleDef[] = rulesOf(defs);
  const set = (rule: RuleId): RuleSet => ruleSet(rules, rule);
  const sigs = STATE_RULES.map((r) => r + ':' + sigOf(set(r))).join('|');
  const kept = useStateRules(m, sigs);
  const lines = useOfficeLines(m);
  const cards = ms.cards.map((c) => ({
    def: c.def,
    value: factsFrom(c.def, ms.range, answersOf(c.def, ms.range, ms.data.get)).value,
  }));
  const all = useMemo(() => {
    const own = STATE_RULES.flatMap((r) => {
      const k = kept[r];
      return k && k.sig === sigOf(set(r)) && set(r).on ? k.list : [];
    });
    const limits = limitInputs(cards, ms.range).flatMap((x) => limitFinding(x, set('measureLimit')) ?? []);
    const old = lines ? [oldOffices(lines, today, set('oldOffice'))].flatMap((f) => f ?? []) : [];
    return sortFindings([...own, ...limits, ...old]);
    // `cards` is made of the kept answers: its text changes when an answer comes
  }, [
    kept,
    lines,
    sigs,
    JSON.stringify(cards.map((c) => [c.def.id, c.def.limit, c.value])),
    ms.range.from,
    ms.range.to,
    today,
  ]);
  const { shown, hidden } = splitHidden(all, rules);
  const save = async (def: RuleDef) => {
    if (!ms.readOnly) await run({ t: 'saveDef', def });
  };
  return {
    shown,
    hidden,
    waiting: !m.all && STATE_RULES.some((r) => set(r).on && kept[r]?.sig !== sigOf(set(r))),
    set,
    readOnly: ms.readOnly,
    hide: (f) => save(hideFinding(defs, f)),
    show: (f) => save(showFinding(defs, f)),
    showAll: (rule) => save(showAllOf(defs, rule)),
    change: (rule, patch) => save(patchRule(defs, rule, patch)),
    reset: async (rule) => {
      if (!ms.readOnly && rules.some((d) => d.rule === rule)) await run({ t: 'deleteDef', id: 'rule:' + rule });
    },
  };
}
