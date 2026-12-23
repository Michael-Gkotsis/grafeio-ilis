// The menu of a picked range in the leave plan.
// Purpose: `PlanMenu` lists the leave kinds (those that use a balance), «Απαλλαγή», «Άλλη κατάσταση…», «Δεν θέλει υπηρεσία»
//   and «Σβήσε», with a ⚠ on the kinds that would take the balance below 0 (they still save).
// Does NOT: write anything (it calls `go`; model/usePlanWrite.tsx writes).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { useMemo, useState } from 'react';
import { proposedCadreFree } from '../../../../core/cadre/leaveDays';
import { readyCadreOf } from '../../../../core/people/cadreAbsOwn';
import { daysTxt, leaveCfgOf, leaveOverdraft, usesQuota } from '../../../../shared/cadreBalance';
import { planCode, rangeTxt, type PlanFam } from '../../../../shared/cadrePlan';
import { daysBetween } from '../../../../shared/dates';
import { cadreAbsKinds, rankTxt } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { Button, Select, type ValueEvent } from '../../../shared/ui';
import { apalAfter, type PlanOp, type PlanPick } from '../model/planOps';
import { cadreShows } from '../model/cadreShows';

/** Props of `PlanMenu`. `empty`: no status and no «Δεν θέλει υπηρεσία» in the range, so «Σβήσε» is grey. */
export interface PlanMenuProps {
  pick: PlanPick;
  empty: boolean;
  go: (op: PlanOp) => void;
}

/** The warning texts per kind of the menu, from the balances the range would take below 0. */
function useMenuWarnings(pick: PlanPick, leaveKinds: string[]) {
  const { state, today } = useStore();
  const { c, from, to } = pick;
  return useMemo(() => {
    const warn = new Map<string, string>();
    for (const k of leaveKinds) {
      const free = proposedCadreFree(state.settings, k, from, to);
      const o = leaveOverdraft(state, c.id, { kind: k, from, to, free });
      if (o.length)
        warn.set(k, o.map((x) => x.name + ' ' + x.year + ': θα μείνει ' + daysTxt(x.left) + ' μέρες').join(' · '));
    }
    const a = apalAfter(state, c, from, to, today);
    if (a != null) warn.set('apal', 'Δεν έχει αρκετές απαλλαγές: θα μείνουν ' + daysTxt(a));
    return warn;
  }, [state.cadreAbs, state.cadreGrants, state.guards, state.dutyLog, state.settings, c.id, from, to]);
}

const option = (k: [string, string, string]) => (
  <option key={k[0]} value={k[0]}>
    {k[1]}
  </option>
);

/** The menu. */
export function PlanMenu({ pick, empty, go }: PlanMenuProps) {
  const { state } = useStore();
  const lists = state.settings.lists;
  const { hkai, duty } = cadreShows(state.settings);
  const { c, from, to } = pick;
  const [other, setOther] = useState(false);
  const [kind, setKind] = useState('');
  const cfg = leaveCfgOf(state.settings);
  const kinds = cadreAbsKinds(lists);
  const leave = kinds.filter((k) => k[0] !== 'apal' && cfg.quotas.some((q) => usesQuota(q, k[0], lists)));
  const rest = kinds.filter((k) => k[0] !== 'apal' && !leave.includes(k));
  // the ready leaves come last in the list, under «Άλλες άδειες»
  const ready = readyCadreOf(lists);
  const warn = useMenuWarnings(
    pick,
    leave.map((k) => k[0]),
  );
  const n = daysBetween(from, to);
  const item = (k: string, label: string, fam: PlanFam) => (
    <button
      type="button"
      role="menuitem"
      key={k}
      className="mg-menu__it"
      data-tip={warn.get(k) ? '⚠ ' + warn.get(k) + ' (αποθηκεύεται κανονικά)' : undefined}
      data-tip-side="right"
      onClick={() => go({ t: 'state', kind: k })}
    >
      <i className={'mg-sw mg-' + fam} />
      <span>{label}</span>
      {warn.has(k) && (
        <b className="mg-menu__warn" role="img" aria-label="Προειδοποίηση">
          ⚠
        </b>
      )}
    </button>
  );
  return (
    <>
      <div className="mg-menu__head">
        <b>
          {rankTxt(c)} {c.last}
        </b>
        <span>
          {rangeTxt({ from, to })} · {n} {n === 1 ? 'μέρα' : 'μέρες'}
        </span>
      </div>
      {!other ? (
        <div className="mg-menu__list">
          {leave.map((k) => item(k[0], k[1], planCode(k[0], state.settings).fam))}
          {item('apal', 'Απαλλαγή', 'apal')}
          <button type="button" role="menuitem" className="mg-menu__it" onClick={() => setOther(true)}>
            <i className="mg-sw mg-other" />
            <span>Άλλη κατάσταση…</span>
          </button>
          <div className="mg-menu__sep" />
          {duty && (
            <button type="button" role="menuitem" className="mg-menu__it" onClick={() => go({ t: 'noduty' })}>
              <i className="mg-sw mg-no">✕</i>
              <span>Δεν θέλει υπηρεσία</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="mg-menu__it"
            disabled={empty}
            data-tip={empty ? 'Δεν υπάρχει κάτι να σβηστεί σε αυτές τις μέρες' : undefined}
            onClick={() => go({ t: 'clear' })}
          >
            <i className="mg-sw mg-clr">⌫</i>
            <span>Σβήσε</span>
          </button>
        </div>
      ) : (
        <div className="mg-menu__other">
          <label className="field__label" htmlFor="mg-k">
            {hkai ? 'Κατάσταση (στήλη της ' + HK() + ')' : 'Κατάσταση'}
          </label>
          <Select id="mg-k" className="ui-input" value={kind} onChange={(e: ValueEvent) => setKind(e.target.value)}>
            <option value="">Διάλεξε…</option>
            {rest.filter((k) => !ready.has(k[0])).map(option)}
            {rest.some((k) => ready.has(k[0])) && (
              <optgroup label="Άλλες άδειες">{rest.filter((k) => ready.has(k[0])).map(option)}</optgroup>
            )}
          </Select>
          <div className="mg-menu__acts">
            <Button size="sm" variant="ghost" onClick={() => setOther(false)}>
              Πίσω
            </Button>
            <Button size="sm" disabled={!kind} why="Διάλεξε κατάσταση" onClick={() => go({ t: 'state', kind })}>
              Βάλε
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
