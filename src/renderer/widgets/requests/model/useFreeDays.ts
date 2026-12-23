// «Μέρες που δεν χρεώνονται» of the approval window of ONE request.
// Purpose: `useFreeDays` gives the field (null when the leave has none) and the number that goes with the approval.
// Does NOT: draw (entities/leave-limit `FreeDaysField`) or approve.
// Owner layer: renderer/widgets/requests. Covering test: test/leave-ready-ui.test.ts.
// @decision Michael 23/12 (ΦΕΚ proposal 8).
import { useState } from 'react';
import { edgeDays } from '../../../../core/leaves/freeDays';
import { daysBetween } from '../../../../core/lib/dates';
import type { PersonRequest } from '../../../../shared/domain';
import { hasFreeDays, keyFor } from '../../../entities/leave-limit';
import { useStore } from '../../../shared/model';

/** The number is proposed from the holidays at the two ends of the leave; the clerk may change it. */
export function useFreeDays(r: PersonRequest) {
  const { state } = useStore();
  const [typed, setTyped] = useState<string | null>(null);
  const lv = r.leave!;
  const first = lv.leaveFrom ?? lv.from;
  const key = keyFor(lv.type, lv.kind);
  if (!key || !hasFreeDays(state, [r.pid], key)) return { field: null, free: 0 };
  const edge = edgeDays(state.settings, first, lv.to);
  const value = typed ?? String(edge.length);
  return { field: { value, edge, onChange: setTyped }, free: Math.min(Number(value) || 0, daysBetween(first, lv.to)) };
}
