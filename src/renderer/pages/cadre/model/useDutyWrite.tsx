// What the «Υπηρεσίες στελεχών» view writes and exports.
// Purpose: `useDutyWrite` writes a duty or a range of duties for a member (asking for a cause first when a ⚠ applies),
//   removes duties, and exports the month to Excel or to the print preview.
// Does NOT: draw anything or decide who may do a duty (core/cadre/dutyEligible.ts gives the reasons; nothing here blocks).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useState } from 'react';
import { runsOn, type Reason } from '../../../../shared/cadreDuty';
import { monthLabel, rangeTxt } from '../../../../shared/cadrePlan';
import { dm, type ISODate } from '../../../../shared/dates';
import type { Cadre, CadreService } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';
import { onceKeyOfCadre } from '../../../../core/duty/dutyOnce';
import type { DutyOnceAsk } from '../../../features/duty-once';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';

/** The question state: the duty that has ⚠ and waits for a cause. */
export interface DutyAsk {
  c: Cadre;
  svc: CadreService;
  days: ISODate[];
  reasons: Reason[];
}

/**
 * @param ym - the shown month (YYYY-MM), for the export
 * @param ask - the «Μετρά για 1» question of the view (a member who now has 2 duties on a day, e.g. a post too)
 */
export function useDutyWrite(ym: string, ask: DutyOnceAsk['ask']) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const [why, setAsk] = useState<DutyAsk | null>(null);
  // one duty (`saveCadreDuty`), or many at once (`setCadreDuties`); the days the service does not run on are left out
  const assign = async (c: Cadre, svc: CadreService, ds: ISODate[], why?: string) => {
    const w = rankTxt(c) + ' ' + c.last;
    const list = ds.filter((d) => runsOn(svc, d) || ds.length === 1);
    if (!list.length) return;
    const ok =
      list.length === 1
        ? await run(
            { t: 'saveCadreDuty', duty: { date: list[0], svc: svc.id, cid: c.id, ...(why ? { why } : {}) } },
            false,
          )
        : await run(
            {
              t: 'setCadreDuties',
              add: list.map((d) => ({ date: d, svc: svc.id, cid: c.id, ...(why ? { why } : {}) })),
              del: [],
              text: w + ', ' + svc.name + ' ' + rangeTxt({ from: list[0], to: list[list.length - 1] }),
            },
            false,
          );
    ask(state, ok, list, [onceKeyOfCadre(c.id)]); // 2 duties on one day (e.g. a soldiers' post too): how many count
    if (ok)
      toast({
        text:
          w +
          ': ' +
          svc.name +
          ' ' +
          (list.length === 1 ? dm(list[0]) : list.length + ' μέρες') +
          (why ? ' (παρά τα ⚠)' : ''),
        actions: [undoMark()],
      });
  };
  // a ⚠ asks for a cause first; without one the duty is written at once
  const choose = (c: Cadre, svc: CadreService, ds: ISODate[], reasons: Reason[], close: () => void) => {
    close();
    if (reasons.length) setAsk({ c, svc, days: ds, reasons });
    else assign(c, svc, ds);
  };
  const removeIds = async (ids: string[], text: string) => {
    if (!ids.length) return;
    const ok =
      ids.length === 1
        ? await run({ t: 'deleteCadreDuty', id: ids[0] }, false)
        : await run({ t: 'setCadreDuties', add: [], del: ids, text }, false);
    if (ok)
      toast({
        text: ids.length === 1 ? 'Βγήκε η υπηρεσία' : 'Βγήκαν ' + ids.length + ' υπηρεσίες',
        actions: [undoMark()],
      });
  };
  const exportXl = async (print: boolean) => {
    setXl(print ? 'print' : 'xl');
    try {
      const r = await window.api.exportCadreDuty(ym, print);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({
          text: 'Βγήκε ' + fileWhere(r.file) + ': υπηρεσίες στελεχών ' + monthLabel(ym).toLowerCase() + '.',
          actions: [folderAction()],
        });
    } finally {
      setXl('');
    }
  };
  return { xl, ask: why, setAsk, assign, choose, removeIds, exportXl };
}
