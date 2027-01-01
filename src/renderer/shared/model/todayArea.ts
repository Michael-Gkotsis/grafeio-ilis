// The place on «Σήμερα» for the views of «Αναλύσεις».
//
// Purpose: `TodayAreaCtx` holds the element the shell puts there; `useTodayArea` reads it. `TodayViewCtx` draws one view
//   for a page with a stored layout (`useTodayViewDraw`); `TodayPickCtx` opens the window of the views (`useTodayPicker`).
// Does NOT: draw it (app/TodayAnalyses.tsx) or load the table code.
// Owner layer: renderer/shared/model. Why: a page may not import another page, so the app layer hands it over.
// Covering test: test/tableview-today-screen.test.ts.
import { createContext, useContext, type ReactNode } from 'react';

/** The default is nothing: a screen mounted alone shows no views. */
export const TodayAreaCtx = createContext<ReactNode>(null);

/** The views of «Αναλύσεις» on «Σήμερα», or nothing. */
export const useTodayArea = () => useContext(TodayAreaCtx);

/** Draws the card of ONE view by its id, for a page with a stored layout. */
export type TodayViewDraw = (id: string) => ReactNode;
const noView: TodayViewDraw = () => null;
export const TodayViewCtx = createContext<TodayViewDraw>(noView);
export const useTodayViewDraw = () => useContext(TodayViewCtx);

/** Opens the window «Προβολές στο Σήμερα»; `onClose` takes it away. The default shows nothing. */
export type TodayPicker = (onClose: () => void) => ReactNode;
const noPicker: TodayPicker = () => null;
export const TodayPickCtx = createContext<TodayPicker>(noPicker);
export const useTodayPicker = () => useContext(TodayPickCtx);
