// «Άνοιξε τον χάρτη…» από οποιαδήποτε οθόνη (βήμα 2δ του «Χάρτη προτύπου», Michael 4/12): όταν το αρχείο υπηρεσιών της μονάδας δεν γεμίζει (χάρτης που δεν
// τελείωσε, άγνωστο έντυπο), το παράθυρο της εξαγωγής (common.ts ExportProvider) και η προεπισκόπηση (realPreview.ts) δείχνουν κουμπί που ανοίγει την οθόνη
// «Χάρτης…» αυτού του εντύπου. Εδώ μόνο το context: το παράθυρο το κρατά το app.ts, ώστε το common.ts και το realPreview.ts να μην εισάγουν την οθόνη του
// χάρτη (εκείνη τα εισάγει ήδη).
import { createContext, useContext } from 'react';
import type { FormKind } from '../shared/sources';

export const MapOpenCtx = createContext<(form: FormKind) => void>(() => {});
export const useMapOpen = () => useContext(MapOpenCtx);
