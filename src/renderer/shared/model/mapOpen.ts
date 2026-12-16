// «Άνοιξε τον χάρτη…»: any screen can ask the shell to open the template map of a form.
// Purpose: `MapOpenCtx` holds the function that opens the screen «Χάρτης…» of a form; `useMapOpen` reads it. The export
// gate (ExportProvider.tsx) and the preview (widgets/real-preview) call it when the unit's services file does not fill;
// «Νέα υπηρεσία» calls it with a `PendingCopy` (PC.4a) so the map opens with the rows of the new service already copied.
// Does NOT: draw the map screen (features/cell-map) or hold the dialog (app/MapOpenProvider.tsx does).
// Owner layer: renderer/shared/model. Why: shared and widgets must not import a feature; a context turns the call around
// (main #590, step 2d of the template map).
// Covering test: test/cell-map-stop.test.ts, test/pc4-place.test.ts.
import { createContext, useContext } from 'react';
import type { FormKind } from '../../../shared/sources';

/**
 * A new service that waits for its rows in the unit's file (PC.4a): the map opens on the services form `phase`, copies the
 * rows of the service `like` below the rows of `under` (or below its own rows) and makes `name` the service of the new rows.
 * Nothing is stored by the save of the service: the user saves the map with «Αποθήκευση και χρήση» (@decision Michael Q17).
 */
export interface PendingCopy {
  /** The set of services the new service is in (`SvcOpt` of this form). */
  phase: string;
  /** Name of the new service (the words of the banner; the map finds it by this name only when `id` is missing). */
  name: string;
  /** `SvcOpt.value` of the new service (`blk:<id>`), known after the save. */
  id?: string;
  /** `SvcOpt.value` of the service whose rows are copied («Όπως η υπηρεσία…»). */
  like: string;
  /** `SvcOpt.value` of the service the new one follows in the order of the paper; missing = below `like`. */
  under?: string;
}

/** What a caller may add to «Άνοιξε τον χάρτη…». */
export interface MapOpenOpts {
  pending?: PendingCopy;
}

/** Opens the map screen of a form; the default does nothing (no provider). */
export const MapOpenCtx = createContext<(form: FormKind, opts?: MapOpenOpts) => void>(() => {});

/** The function behind «Άνοιξε τον χάρτη…». */
export const useMapOpen = () => useContext(MapOpenCtx);
