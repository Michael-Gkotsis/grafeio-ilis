// «Άνοιξε τον χάρτη…»: any screen can ask the shell to open the template map of a form.
// Purpose: `MapOpenCtx` holds the function that opens the screen «Χάρτης…» of a form; `useMapOpen` reads it. The export
// gate (ExportProvider.tsx) and the preview (widgets/real-preview) call it when the unit's services file does not fill.
// Does NOT: draw the map screen (features/cell-map) or hold the dialog (app/MapOpenProvider.tsx does).
// Owner layer: renderer/shared/model. Why: shared and widgets must not import a feature; a context turns the call around
// (main #590, step 2d of the template map).
// Covering test: test/cell-map-stop.test.ts.
import { createContext, useContext } from 'react';
import type { FormKind } from '../../../shared/sources';

/** Opens the map screen of a form; the default does nothing (no provider). */
export const MapOpenCtx = createContext<(form: FormKind) => void>(() => {});

/** The function behind «Άνοιξε τον χάρτη…». */
export const useMapOpen = () => useContext(MapOpenCtx);
