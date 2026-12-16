// The designed header of the Ημερήσια Διαταγή as the screen shows it.
// Purpose: `useHeadView(settings, date, headId)` gives what `hdPageHtml` needs to draw the header (or null for «Όπως σήμερα»),
//   and reads the pictures of the header once each.
// Does NOT: draw anything or write a file (the Word file is made in main).
// Owner layer: renderer/widgets/hd. Why: the preview shows what will be printed (Michael, 13/11: document headers with pictures).
// Covering test: test/doc-head.test.ts (hdHeadHtml).
import { useEffect, useMemo, useState } from 'react';
import { headFor } from '../../../../shared/docHead';
import type { ISODate } from '../../../../shared/dates';
import { hdHeadDate, type HdHeadView } from '../../../../shared/hd';
import type { Settings } from '../../../../shared/domain';
import type { AppState } from '../../../../core/model/state';
import { headWords } from '../../../../core/forms/textWords';

/** @returns the header view for `headId` (undefined = the first choice of the Ημερήσια Διαταγή), or null for «Όπως σήμερα» */
export function useHeadView(
  settings: Settings,
  date: ISODate,
  headId: string | undefined,
  state?: AppState,
): HdHeadView | null {
  const hd0 = headFor(settings, 'hd', headId);
  // the value words of the text lines are filled for the day of the page, like the Word and the Excel
  const hd = useMemo(() => (hd0 && state ? headWords(hd0, date, state) : hd0), [hd0, date, state]);
  const ids = hd ? [...new Set(hd.z.flat().flatMap((it) => (it.k === 'img' && it.id ? [it.id] : [])))] : [];
  const [imgs, setImgs] = useState<Record<string, string | null>>({});
  const key = ids.join(',');
  useEffect(() => {
    let on = true;
    (async () => {
      for (const id of ids.filter((x) => !(x in imgs))) {
        let u: string | null = null;
        try {
          u = await window.api.readImage(id);
        } catch {
          /* a missing file: the box stays empty */
        }
        if (on) setImgs((m) => ({ ...m, [id]: u }));
      }
    })();
    return () => {
      on = false;
    };
  }, [key]);
  return useMemo(
    () => (hd ? { head: hd, date: hdHeadDate(settings, date), img: (id: string) => imgs[id] ?? null } : null),
    [hd, settings.place, date, imgs],
  );
}
