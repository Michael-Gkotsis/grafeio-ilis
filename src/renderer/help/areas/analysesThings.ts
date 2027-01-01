// «Βοήθεια» › Αναλύσεις: the jobs of this area, step by step, in the words of the screens.
// Purpose: the tables of other things than soldiers, of analyses.ts (a file holds at most 400 lines).
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpTask } from '../types';

export const analysesThingsTasks: HelpTask[] = [
  {
    id: 'analyses-rooms',
    title: 'Φτιάξε πίνακα με τα κρεβάτια',
    go: { view: 'rooms', params: { rmTab: 'table' }, label: 'Θάλαμοι' },
    needs: 'analyses+rooms',
    keys: 'θάλαμοι, κρεβάτια, φοριαμοί, κάλυψη, πίνακας',
    body: `1. Στους «Θάλαμοι» πάτα την καρτέλα «Πίνακας».
2. Πάτα «Άνοιξέ το στις Αναλύσεις».
3. Πάτα «Στήλες» και τσέκαρε αυτά που θέλεις να βλέπεις.
4. Για να τον κρατήσεις πάτα «Αποθήκευση ως…».

Ο πίνακας έχει μια γραμμή για κάθε θάλαμο, με τα ίδια νούμερα με την καρτέλα «Πίνακας».`,
  },
  {
    id: 'analyses-things',
    title: 'Φτιάξε πίνακα με όπλα, οχήματα ή υπηρεσίες',
    go: { view: 'analyses', label: 'Αναλύσεις' },
    needs: 'analyses',
    keys: 'όπλα, οχήματα, υλικό, συντήρηση, καύσιμα, θέσεις, υπηρεσίες, έξοδοι, κινήσεις όπλων, θέσεις όπλων, κάτοψη, αιτήσεις, λήξεις, σημειώσεις, απουσίες, μέτρα',
    body: `1. Στις «Αναλύσεις» πάτα «Γραμμές».
2. Διάλεξε τι θα είναι μια γραμμή, π.χ. «Όπλα», «Θέσεις όπλων», «Οχήματα», «Υλικό», «Συντηρήσεις και καύσιμα», «Καταστάσεις», «Υπηρεσίες», «Αιτήσεις», «Λήξεις» ή «Σημειώσεις».
3. Πάτα «Στήλες» και τσέκαρε αυτά που θέλεις.

Κάθε γραμμή είναι ένα πράγμα και κάτω βγαίνει το σύνολο.
! Η κάθε επιλογή φαίνεται μόνο αν υπάρχουν τέτοιες εγγραφές.`,
  },
  {
    id: 'analyses-cadre',
    title: 'Μέτρησε στελέχη σε πίνακα',
    go: { view: 'analyses', label: 'Αναλύσεις' },
    needs: 'analyses',
    keys: 'στελέχη, αξιωματικοί, όλοι, μετράνε',
    body: `1. Στις «Αναλύσεις» πάτα «Στήλες».
2. Στο «Μετράνε» διάλεξε «Στελέχη» ή «Όλοι».
3. Διάλεξε τις στήλες που έμειναν διαθέσιμες.

Οι αριθμοί μετρούν και τα στελέχη.
! Κάποιες στήλες δεν μετρούν στελέχη και τότε η επιλογή δεν φαίνεται ή εξηγεί γιατί.`,
  },
];
