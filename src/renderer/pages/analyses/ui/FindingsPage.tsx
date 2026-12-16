// The page «Η εικόνα της Ίλης»: every finding, the hidden ones, and the five rules with their switch.
//
// Purpose: `FindingsPage` draws the findings as cards in two columns (mockup d1), «Κρυμμένα» with «Δείξε ξανά», and a card
//   «Οι κανόνες» with a row for each rule: its words, a switch and «Άλλαξε» (the rule page).
// Does NOT: ask the worker (useFindings.ts, kept by the screen) or change a rule's numbers (RulePage.tsx).
// Owner layer: renderer/pages/analyses. Why: the user can always see what the app looks at and turn a rule off; a rule that is
//   off makes no finding, so this list is the only place it can be turned on again.
// Covering test: test/analyses-findings-screen.test.ts.
import { RULE_IDS } from '../../../../core/analytics/ruleDefs';
import { hasTree as treeOf } from '../../../../core/org';
import { useOrg, Writable } from '../../../shared/model';
import { Button, Card, PageHeader, Switch } from '../../../shared/ui';
import { pictureTitle, RULE_TITLE, ruleWords, stripLine } from '../model/findingsView';
import type { AnalysisModel } from '../model/useAnalysis';
import type { FindingsModel } from '../model/useFindings';
import { useFindingAct } from '../model/useFindingAct';
import type { MeasuresModel } from '../model/useMeasures';
import { FindingCard } from './FindingCard';

/** The list page. */
export function FindingsPage({ m, ms, fd }: { m: AnalysisModel; ms: MeasuresModel; fd: FindingsModel }) {
  // «Παλιά στοιχεία γραφείου» means nothing to an office with no offices below
  const hasTree = treeOf(useOrg().org);
  const act = useFindingAct(m, ms);
  const line = stripLine(fd.shown, fd.hidden.length);
  return (
    <div className="an__main an__fpage">
      <PageHeader
        title={pictureTitle()}
        sub="Η εφαρμογή κοιτάζει τα στοιχεία και γράφει ό,τι ξεχωρίζει. Κάθε πρόταση έχει τον κανόνα της, που βλέπεις και αλλάζεις."
      >
        <Button variant="ghost" onClick={m.home}>
          ‹ Τι παρακολουθώ
        </Button>
      </PageHeader>
      {line && <p className="an__note">{line}</p>}
      {fd.shown.length === 0 ? (
        <p className="an__note">{fd.waiting ? 'Κοιτάζω τα στοιχεία…' : 'Τώρα δεν υπάρχει κάτι που να ξεχωρίζει.'}</p>
      ) : (
        <ul className="an__fgrid an__fgrid--two">
          {fd.shown.map((f) => (
            <FindingCard
              key={f.key}
              f={f}
              onAct={() => act(f)}
              onWhy={() => m.toFinding(f.rule, f.key)}
              onHide={fd.readOnly ? undefined : () => void fd.hide(f)}
            />
          ))}
        </ul>
      )}
      {fd.hidden.length > 0 && (
        <Card title={'Κρυμμένα (' + fd.hidden.length + ')'}>
          <ul className="an__fhidden">
            {fd.hidden.map((f) => (
              <li key={f.key} className="an__fhidden-row">
                <span>{f.sentence}</span>
                <Writable>
                  <button type="button" className="an__flink" onClick={() => void fd.show(f)}>
                    Δείξε ξανά
                  </button>
                </Writable>
              </li>
            ))}
          </ul>
          <p className="an__note">Ένα κρυμμένο εύρημα ξαναφαίνεται μόνο του όταν αλλάξουν οι αριθμοί του.</p>
        </Card>
      )}
      <Card title="Οι κανόνες">
        <ul className="an__frules">
          {RULE_IDS.filter((r) => r !== 'oldOffice' || hasTree).map((r) => {
            const s = fd.set(r);
            return (
              <li key={r} className="an__frule" data-rule={r}>
                <div className="an__frule-text">
                  <b>{RULE_TITLE[r]}</b>
                  <span className="an__note">{ruleWords(r, s)}</span>
                </div>
                <Writable>
                  <Switch
                    checked={s.on}
                    label={'Ισχύει: ' + RULE_TITLE[r]}
                    onChange={(on) => void fd.change(r, { on })}
                  >
                    {s.on ? 'Ισχύει' : 'Δεν ισχύει'}
                  </Switch>
                </Writable>
                <button type="button" className="an__flink" onClick={() => m.toFinding(r, null)}>
                  Άλλαξε
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
