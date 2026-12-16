// One finding and its rule (mockup d2): the sentence and its numbers, the rule the user changes, and what he can do.
//
// Purpose: `RulePage` draws «‹ Η εικόνα της Ίλης», the finding (if there is one now) with its chart and the lines of
//   «Γιατί;», the card «Πώς το βρήκε η εφαρμογή» (the numbers of the rule in boxes, the tone, the switch, «Επαναφορά») and the
//   card «Τι μπορείς να κάνεις» («Ποιοι είναι (N)», the action, «Κρύψε»).
// Does NOT: ask the worker (useFindings.ts) or run a rule. A change saves when the box loses focus or Enter is pressed: ONE
//   `saveDef`, one undo.
// Owner layer: renderer/pages/analyses. Why: a rule is never hidden: the page says the rule in words with the numbers in force and
//   «Η εφαρμογή δεν μαντεύει» so the user knows a change here is a change for every later day.
// Covering test: test/analyses-findings-screen.test.ts.
import { useState } from 'react';
import type { Finding } from '../../../../core/analytics/findingTypes';
import type { RuleId, RuleTone } from '../../../../core/analytics/ruleDefs';
import { Writable, useStore } from '../../../shared/model';
import { Button, Card, PageHeader, Select, Switch } from '../../../shared/ui';
import { RULE_FIELDS, RULE_TITLE, pictureTitle, ruleWords, type RuleField } from '../model/findingsView';
import { numberOf } from '../model/ruleEdit';
import { whoRows } from '../model/view';
import type { AnalysisModel } from '../model/useAnalysis';
import type { FindingsModel } from '../model/useFindings';
import { useFindingAct } from '../model/useFindingAct';
import type { MeasuresModel } from '../model/useMeasures';
import { FindingChart } from './FindingCard';

/** A number box: it keeps what is typed and saves a good number on blur or Enter; a bad text goes back. */
function NumberBox({ field, value, rule, fd }: { field: RuleField; value: number; rule: RuleId; fd: FindingsModel }) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  const save = () => {
    const n = numberOf(text, field.min);
    if (n == null) setText(String(value));
    else if (n !== value) void fd.change(rule, { [field.key]: n });
  };
  return (
    <input
      className="ui-input an__fnum"
      inputMode="numeric"
      aria-label={field.before + ' ' + field.after}
      value={text}
      disabled={fd.readOnly}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && save()}
    />
  );
}

/** The people of a finding as a list (rank and name), from the state on the screen. */
function WhoBox({ f }: { f: Finding }) {
  const { state } = useStore();
  const rows = whoRows(state, f.who ?? []);
  if (rows.length === 0) return <p className="an__note">Πίσω από αυτό δεν υπάρχουν άτομα.</p>;
  return (
    <ul className="an__who" aria-label="Ποιοι είναι">
      {rows.map((r) => (
        <li key={r.key}>
          <span className="an__who-rank">{r.rank}</span> {r.name}
        </li>
      ))}
    </ul>
  );
}

/** The page of rule `rule`, with the finding `key` when it is still there. */
export function RulePage({
  m,
  ms,
  fd,
  rule,
  keyOf,
}: {
  m: AnalysisModel;
  ms: MeasuresModel;
  fd: FindingsModel;
  rule: RuleId;
  keyOf: string | null;
}) {
  const act = useFindingAct(m, ms);
  const s = fd.set(rule);
  const f = [...fd.shown, ...fd.hidden].find((x) => x.key === keyOf);
  const hiddenNow = !!f && fd.hidden.includes(f);
  return (
    <div className="an__main an__rpage">
      <PageHeader
        title={f ? f.sentence : RULE_TITLE[rule]}
        sub={f ? RULE_TITLE[rule] : 'Δεν υπάρχει εύρημα τώρα για αυτόν τον κανόνα.'}
      >
        <Button variant="ghost" onClick={m.toFindings}>
          ‹ {pictureTitle()}
        </Button>
      </PageHeader>
      <div className="an__rgrid">
        {f ? (
          <Card title="Τι βρήκε">
            <FindingChart f={f} />
            <ul className="an__finding-lines">
              {f.why.lines.map((l) => (
                <li key={l} className="an__finding-line">
                  {l}
                </li>
              ))}
            </ul>
            {f.lines && f.lines.length > 0 && (
              <ul className="an__finding-lines">
                {f.lines.map((l) => (
                  <li key={l} className="an__finding-line">
                    {l}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : (
          <Card title="Τι βρήκε">
            <p className="an__note">Με τους αριθμούς που έχεις βάλει, δεν υπάρχει εύρημα τώρα.</p>
          </Card>
        )}
        <div className="an__rside">
          <Card title="Πώς το βρήκε η εφαρμογή">
            <p className="an__rule-words">{ruleWords(rule, s)}.</p>
            <div className="an__rule">
              {RULE_FIELDS[rule].map((field) => (
                <div key={field.key} className="an__rule-row">
                  <span>{field.before}</span>
                  <NumberBox field={field} value={s[field.key]} rule={rule} fd={fd} />
                  <span>{field.after}</span>
                </div>
              ))}
              <div className="an__rule-row">
                <span>Σοβαρότητα</span>
                <Select
                  aria-label="Σοβαρότητα"
                  value={s.tone}
                  disabled={fd.readOnly}
                  onChange={(e) => void fd.change(rule, { tone: e.target.value as RuleTone })}
                >
                  <option value="bad">Προσοχή</option>
                  <option value="warn">Να το ξέρεις</option>
                </Select>
              </div>
            </div>
            <Writable>
              <Switch
                checked={s.on}
                label={'Ισχύει: ' + RULE_TITLE[rule]}
                onChange={(on) => void fd.change(rule, { on })}
              >
                {s.on ? 'Ισχύει' : 'Δεν ισχύει'}
              </Switch>
              <Button variant="outline" size="sm" onClick={() => void fd.reset(rule)}>
                Επαναφορά των αριθμών
              </Button>
            </Writable>
            <p className="an__note">
              Αλλαγή εδώ = αλλαγή για όλες τις επόμενες μέρες. Η εφαρμογή δεν «μαντεύει»: κάθε πρόταση έχει κανόνα που
              βλέπεις και αλλάζεις.
            </p>
          </Card>
          {f && (
            <Card title="Τι μπορείς να κάνεις">
              <div className="an__ract">
                {f.act.t !== 'who' && (
                  <Button size="sm" onClick={() => act(f)}>
                    {f.actLabel}
                  </Button>
                )}
                <Writable>
                  {hiddenNow ? (
                    <Button variant="outline" size="sm" onClick={() => void fd.show(f)}>
                      Δείξε ξανά
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => void fd.hide(f)}>
                      Κρύψε
                    </Button>
                  )}
                </Writable>
              </div>
              {f.who && f.who.length > 0 && (
                <>
                  <h3 className="an__rwho">Ποιοι είναι ({f.who.length})</h3>
                  <WhoBox f={f} />
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
