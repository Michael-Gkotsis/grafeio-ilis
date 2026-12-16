// The state of the page «Δικό μου πεδίο»: the draft of the field, the formula row, the trial, and the save.
//
// Purpose: `useFieldPage(m)` holds the draft (name, per, tokens, how it shows, which way is good), gives the presses (`press`,
//   `back` = ⌫, `addNum`), the reading of the row (`parsed`, `words`), the choices of the list, the trial and the checks, and
//   `save` = ONE `saveDef` command (one undo), then the question measures the saved field. `pickField` opens another field of the list.
// Does NOT: run the engine itself (useFieldTrial.ts) or draw (ui/FieldPage.tsx).
// Owner layer: renderer/pages/analyses. Why: the user presses; the draft is tokens (fieldDraft.ts), and the tree is made only
//   when the row is whole. A saved field opens through `termToTokens`.
// Covering test: test/analyses-own-field-screen.test.ts.
import { useMemo, useState } from 'react';
import type { OwnFieldDef } from '../../../../core/analytics/defs';
import { combinesText, termSources, termWords } from '../../../../core/analytics/formulaText';
import type { Term } from '../../../../core/analytics/types';
import { nameProblem } from '../../../../core/analytics/saved';
import { useReadOnly, useStore } from '../../../shared/model';
import { applyOwnPick, fieldsOf } from './fieldPick';
import { fieldChecks, type CheckLine } from './fieldChecks';
import { pressToken, termToTokens, tokensToTerm, type Parsed, type Token } from './fieldDraft';
import { searchTerms, termChoices, nextFieldId, type FieldPer, type TermChoice } from './fieldTerms';
import { buildTrial, type TrialView } from './fieldTrial';
import type { AnalysisModel } from './useAnalysis';
import { useFieldTrial, type FieldTrial } from './useFieldTrial';

/** What the user sets besides the formula. */
export interface FieldDraft {
  name: string;
  per: FieldPer;
  tokens: Token[];
  show: NonNullable<OwnFieldDef['show']>;
  dec: NonNullable<OwnFieldDef['dec']>;
  good: OwnFieldDef['good'];
}
const BLANK: FieldDraft = { name: '', per: 'person', tokens: [], show: 'num', dec: 1, good: undefined };
const draftOf = (d: OwnFieldDef | undefined): FieldDraft =>
  d
    ? { name: d.name, per: d.per, tokens: termToTokens(d.expr), show: d.show ?? 'num', dec: d.dec ?? 1, good: d.good }
    : BLANK;

/** «Με λόγια»: the formula in words, then which sources it combines. */
const wordsOf = (t: Term): string => {
  const mix = combinesText(termSources(t));
  return termWords(t) + '.' + (mix ? ' ' + mix + '.' : '');
};

/** What `useFieldPage()` gives. */
export interface FieldPage {
  draft: FieldDraft;
  set: (patch: Partial<FieldDraft>) => void;
  fields: OwnFieldDef[];
  /** The id of the field being edited, or null for a new one. */
  id: string | null;
  parsed: Parsed;
  /** «Με λόγια: …» and «Συνδυάζει …», or '' while the row is not whole. */
  words: string;
  press: (t: Token) => void;
  back: () => void;
  search: string;
  setSearch: (s: string) => void;
  choices: TermChoice[];
  trial: FieldTrial;
  view: TrialView | null;
  checks: CheckLine[];
  /** The reason «Αποθήκευση πεδίου» is closed, or null. */
  why: string | null;
  save: () => Promise<void>;
  readOnly: boolean;
}

/** The page for field `m.fieldId` (null = a new one). */
export function useFieldPage(m: AnalysisModel): FieldPage {
  const { state, run } = useStore();
  const readOnly = useReadOnly();
  const defs = state.anaDefs ?? [];
  const fields = fieldsOf(defs);
  const id = m.fieldId;
  const [draft, setDraft] = useState<FieldDraft>(() => draftOf(fields.find((f) => f.id === id)));
  const [search, setSearch] = useState('');
  const parsed = useMemo(() => tokensToTerm(draft.tokens), [draft.tokens]);
  const term = parsed.ok ? parsed.term : null;
  const trial = useFieldTrial(m.scope, term, draft.name, draft.per);
  const look = { show: draft.show, dec: draft.dec };
  const view = useMemo(
    () => (term && trial.data ? buildTrial(draft.per, term, trial.data, state, look) : null),
    [term, trial.data, draft.per, draft.show, draft.dec, state],
  );
  const choices = useMemo(() => searchTerms(termChoices(draft.per), search), [draft.per, search]);
  const bad = nameProblem(draft.name);
  const why = bad ? bad.replace('την ανάλυση', 'το πεδίο') : parsed.ok ? null : parsed.reason;
  const save = async () => {
    if (readOnly || why || !parsed.ok) return;
    const def: OwnFieldDef = {
      id: id ?? nextFieldId(defs),
      kind: 'field',
      name: draft.name.trim(),
      per: draft.per,
      expr: parsed.term,
      show: draft.show,
      dec: draft.dec,
      ...(draft.good ? { good: draft.good } : {}),
    };
    const next = await run({ t: 'saveDef', def });
    if (!next) return;
    // the field just saved becomes what the question measures (the user made it for this question)
    m.setQ(applyOwnPick(m.q, def));
    m.toSteps();
  };
  return {
    draft,
    set: (p) => setDraft((d) => ({ ...d, ...p })),
    fields,
    id,
    parsed,
    words: term ? wordsOf(term) : '',
    press: (t) => setDraft((d) => ({ ...d, tokens: pressToken(d.tokens, t) })),
    back: () => setDraft((d) => ({ ...d, tokens: pressToken(d.tokens, null) })),
    search,
    setSearch,
    choices,
    trial,
    view,
    checks: term ? fieldChecks(draft.tokens, term, draft.per, view, look) : [],
    why,
    save,
    readOnly,
  };
}
