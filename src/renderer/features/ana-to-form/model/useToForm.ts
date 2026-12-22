// The state of the question «Βάλ' το σε έντυπο…»: where, the name, the days, and the save.
//
// Purpose: `useToForm(ana, heads, onClose)` gives the forms that can take the table, the choices, the days of the period as they
//   would be today, and `save` (one `repBuild` and one `setSettings`, then the form page opens on that form).
// Does NOT: draw (ui/AnaToFormDialog.tsx) or make the numbers.
// Owner layer: renderer/features/ana-to-form. Why: L25.8a; the dialog stays small and the steps are in anaSave.ts.
// Covering test: test/analytics-paper-screen.test.ts.
import { useMemo, useState } from 'react';
import {
  ANA_NAME_MAX,
  anaChoice,
  anaChoices,
  anaSpan,
  withChoice,
  type AnaTable,
} from '../../../../core/analytics/anaTable';
import { anaTargets } from '../../../../core/reports/anaForm';
import { editForm } from '../../../../shared/repPage';
import { useNav, useStore } from '../../../shared/model';
import { putInForm, type Target } from './anaSave';

/** What `useToForm()` gives. */
export function useToForm(ana: AnaTable, heads: string[], onClose: () => void) {
  const { state, run, today } = useStore();
  const nav = useNav();
  const { reports, reportTpls } = state.settings;
  const targets = useMemo(() => anaTargets(reports || [], reportTpls || []), [reports, reportTpls]);
  const [to, setTo] = useState<Target>({ t: 'new' });
  const [per, setPer] = useState(anaChoice(ana));
  const chosen = withChoice(ana, per);
  const [name, setName] = useState(ana.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true);
    setError('');
    const a: AnaTable = { ...chosen, name: name.trim().slice(0, ANA_NAME_MAX) || ana.name };
    const r = await putInForm({ state, run, build: window.api.repBuild }, a, heads, to);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onClose();
    nav.go('reports', { ...editForm(r.id), repTab: 'ready' });
  };
  return {
    targets,
    to,
    setTo,
    per,
    setPer,
    choices: anaChoices(chosen, state, ana),
    name,
    setName,
    busy,
    error,
    span: anaSpan(chosen, state, today),
    save,
  };
}
