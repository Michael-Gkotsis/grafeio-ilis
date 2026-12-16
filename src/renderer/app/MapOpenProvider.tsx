// «Άνοιξε τον χάρτη…»: the provider of the open-map context, and the dialog «Χάρτης…» it opens.
// Purpose: `MapOpenProvider` gives everything below it `useMapOpen` (shared/model/mapOpen.ts) and shows the map screen of
//   the form that was asked for (the ΗΚΑΙ screen for the form `hkai`). The export window and the previews call it when
//   the unit's services file or ΗΚΑΙ file does not fill.
// Does NOT: draw the map screen (features/cell-map) or decide when a template is not ready (main sends `tplStop`).
// Owner layer: renderer/app. Why: shared/model and the widgets must not import a feature, the app layer may (main #590,
//   step 2d of the template map). The map screen is rare, so it loads on demand and stays out of the first file of the app.
// Covering test: test/cell-map-stop.test.ts (the callers), test/architecture.test.ts (layers).
import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { FormKind } from '../../shared/sources';
import { MapOpenCtx, type MapOpenOpts } from '../shared/model';

const CellMapDialog = lazy(async () => ({ default: (await import('../features/cell-map')).CellMapDialog }));
const HkMapDialog = lazy(async () => ({ default: (await import('../features/cell-map')).HkMapDialog }));

/** Mount once around the export provider (Shell does). Must render inside `StoreCtx` and the toast provider. */
export function MapOpenProvider({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState<{ form: FormKind; opts?: MapOpenOpts } | null>(null);
  const form = open?.form ?? null;
  const setForm = (next: FormKind | null) => setOpen(next ? { form: next } : null);
  return (
    <MapOpenCtx.Provider value={(f, opts) => setOpen({ form: f, opts })}>
      {children}
      {form && (
        <Suspense fallback={null}>
          {form === 'hkai' ? (
            <HkMapDialog onClose={() => setForm(null)} />
          ) : (
            <CellMapDialog form={form} pending={open?.opts?.pending} onClose={() => setForm(null)} />
          )}
        </Suspense>
      )}
    </MapOpenCtx.Provider>
  );
}
