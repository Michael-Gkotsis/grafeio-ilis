// «Άνοιξε τον χάρτη…»: the provider of the open-map context, and the dialog «Χάρτης…» it opens.
// Purpose: `MapOpenProvider` gives everything below it `useMapOpen` (shared/model/mapOpen.ts) and shows the map screen of
//   the form that was asked for. The export window and the previews call it when the unit's services file does not fill.
// Does NOT: draw the map screen (features/cell-map) or decide when a template is not ready (main sends `tplStop`).
// Owner layer: renderer/app. Why: shared/model and the widgets must not import a feature, the app layer may (main #590,
//   step 2d of the template map). The map screen is rare, so it loads on demand and stays out of the first file of the app.
// Covering test: test/cell-map-stop.test.ts (the callers), test/architecture.test.ts (layers).
import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { FormKind } from '../../shared/sources';
import { MapOpenCtx } from '../shared/model';

const CellMapDialog = lazy(async () => ({ default: (await import('../features/cell-map')).CellMapDialog }));

/** Mount once around the export provider (Shell does). Must render inside `StoreCtx` and the toast provider. */
export function MapOpenProvider({ children }: { children?: ReactNode }) {
  const [form, setForm] = useState<FormKind | null>(null);
  return (
    <MapOpenCtx.Provider value={setForm}>
      {children}
      {form && (
        <Suspense fallback={null}>
          <CellMapDialog form={form} onClose={() => setForm(null)} />
        </Suspense>
      )}
    </MapOpenCtx.Provider>
  );
}
