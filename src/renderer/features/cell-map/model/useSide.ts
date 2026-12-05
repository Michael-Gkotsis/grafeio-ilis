// «Άλλο φύλλο του αρχείου» inside a dialog «Χάρτης…» (step 5 of the template map).
//
// Purpose: `useSide` keeps the model of the other sheet the screen shows (null = the sheet of the map), asks main for
//   it, and the first time a sheet opens gives its proposals to the caller (a list or a back page cell the app reads
//   there).
// Does NOT: change the draft itself (the caller does, with `onProps`), draw anything, or change a file.
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#601, `goSide` / `showSide` of `CellMapDialog`; #603 for the ΗΚΑΙ dialog). The cells of the
//   other sheet go into the same map with the name of their sheet.
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts, test/cell-map-back.test.ts.
import { useRef, useState } from 'react';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import type { FormKind } from '../../../../shared/sources';
import { useToast } from '../../../shared/ui';

/** What `useSide` needs from the dialog. */
export interface SideCtx {
  form: FormKind;
  file: string | undefined;
  /** The loaded model of the sheet of the map; null while the file is read. */
  model: MapScreen | null;
  /** Runs before another sheet is shown or left (the dialog empties its selection and drops the trial). */
  onGo(): void;
  /** The proposals of the sheet `name`, the first time it opens. */
  onProps(props: MapSlot[], name: string): void;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The hook. `reset` runs with every load of the file. */
export function useSide(ctx: SideCtx) {
  const toast = useToast();
  const [side, setSide] = useState<MapScreen | null>(null);
  const [busy, setBusy] = useState(false);
  // the sheets that gave their proposals already
  const seen = useRef(new Set<string>());
  const main = ctx.model?.sheet || '';
  const go = async (name: string) => {
    const { model, form, file } = ctx;
    if (!model || busy) return;
    ctx.onGo();
    if (!name) return setSide(null);
    setBusy(true);
    try {
      // the ΗΚΑΙ form has no phase
      const phase = form === 'hkai' ? {} : { phase: model.phase };
      const next = await window.api.mapModel(form, { file, sheet: name, ...phase, side: true });
      if (!next.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: next.error });
      if (!seen.current.has(name)) {
        seen.current.add(name);
        ctx.onProps(next.props, name);
      }
      setSide(next);
    } catch (e) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  return {
    /** The model of the other sheet on the screen; null = the sheet of the map. */
    side,
    busy,
    /** The sheet of the map. */
    main,
    /** The sheet on the screen. */
    view: side?.sheet || main,
    go,
    reset: () => {
      setSide(null);
      seen.current = new Set();
    },
  };
}
