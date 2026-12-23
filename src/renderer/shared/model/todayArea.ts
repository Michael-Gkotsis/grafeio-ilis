// The place on «Σήμερα» for the views of «Αναλύσεις».
//
// Purpose: `TodayAreaCtx` holds the element the shell puts there; `useTodayArea` reads it.
// Does NOT: draw it (app/TodayAnalyses.tsx) or load the table code.
// Owner layer: renderer/shared/model. Why: a page may not import another page, so the app layer hands it over.
// Covering test: test/tableview-today-screen.test.ts.
import { createContext, useContext, type ReactNode } from 'react';

/** The default is nothing: a screen mounted alone shows no views. */
export const TodayAreaCtx = createContext<ReactNode>(null);

/** The views of «Αναλύσεις» on «Σήμερα», or nothing. */
export const useTodayArea = () => useContext(TodayAreaCtx);
