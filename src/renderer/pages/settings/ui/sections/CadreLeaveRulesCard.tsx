// «Ρυθμίσεις › Μονάδα και έντυπα › Κανόνες αδειών στελεχών»: the table of the rules of the ΚΥΑ for the στελέχη.
// Purpose: `CadreLeaveRulesCard` shows one row per kind with «Άλλαξε» and, when the clerk changed it, «Όπως το ΦΕΚ».
//   Every press is ONE `setSettings` (one undo).
// Does NOT: hold the words or the change (model/cadreLeaveRulesView.ts). Looks as «Κανόνες αδειών στρατιωτών» (classes
//   `lrules__*` of features/list-edit/ui/leaveRules.css).
// Owner layer: renderer/pages/settings.
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import { Fragment, useState } from 'react';
import type { CadreRuleId } from '../../../../../core/model/cadreLeaveRule';
import { fnShown } from '../../../../shared/lib/functions';
import { FekLink, useStore, Writable } from '../../../../shared/model';
import { Button, Card, useToast } from '../../../../shared/ui';
import { type CadreRuleRow, ruleCmd, ruleName, ruleRows } from '../../model/cadreLeaveRulesView';
import { CadreLeaveRuleDialog } from './CadreLeaveRuleDialog';

/** The registry row of each kind (core/fek/rules.ts). */
const FEK_ID: Record<CadreRuleId, string> = {
  ka: 'cadreKan',
  amd: 'cadreAmd',
  move: 'cadreSmall',
  marriage: 'cadreSmall',
  birth: 'cadreSmall',
  death: 'cadreSmall',
  blood: 'cadreSmall',
  study: 'cadreStudy',
  school: 'cadreStudy',
  sick: 'cadreSick',
};

interface RowProps {
  r: CadreRuleRow;
  onEdit: () => void;
  onBack: () => void;
}

/** One kind: its row and, when the unit changed it, the line under it. */
function RuleLine({ r, onEdit, onBack }: RowProps) {
  return (
    <Fragment>
      <tr>
        <td className="lrules__td">
          {r.name} <FekLink id={FEK_ID[r.id]} />
        </td>
        <td className="lrules__td">{r.sentence}</td>
        <td className="lrules__td">
          <Writable>
            <Button size="sm" variant="outline" onClick={onEdit}>
              Άλλαξε
            </Button>
          </Writable>
        </td>
      </tr>
      {r.diff && (
        <tr>
          <td className="lrules__td" colSpan={3}>
            <span className="lrules__fek">
              {r.diff}
              <Writable>
                <Button size="sm" variant="link" onClick={onBack}>
                  Όπως το ΦΕΚ
                </Button>
              </Writable>
            </span>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function CadreLeaveRulesCard() {
  const { state, run } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState<CadreRuleId | null>(null);
  const save = async (id: CadreRuleId, rule: Parameters<typeof ruleCmd>[2]) => {
    setOpen(null);
    if (await run({ ...ruleCmd(state.settings, id, rule), text: 'Κανόνας άδειας στελεχών: ' + ruleName(id) }, false))
      toast({ text: 'Αποθηκεύτηκε ο κανόνας άδειας.' });
  };
  if (!fnShown(state.settings, 'records.leave', 'c')) return null;
  return (
    <Card title="Κανόνες αδειών στελεχών">
      <div id="st-cadre-leave-rules">
        <table className="lrules__table">
          <thead>
            <tr>
              <th className="lrules__th">Είδος</th>
              <th className="lrules__th">Κανόνας</th>
              <th className="lrules__th" />
            </tr>
          </thead>
          <tbody>
            {ruleRows(state.settings).map((r) => (
              <RuleLine key={r.id} r={r} onEdit={() => setOpen(r.id)} onBack={() => save(r.id, null)} />
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <CadreLeaveRuleDialog
          id={open}
          settings={state.settings}
          onSave={(rule) => save(open, rule)}
          onClose={() => setOpen(null)}
        />
      )}
    </Card>
  );
}
