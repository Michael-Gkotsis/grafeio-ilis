// biome-ignore-all format: dense test, as the other ported duty tests
// Προσομοίωση υπηρεσιών (duty-sim): Ν στρατιώτες, μήνες αυτόματης συμπλήρωσης μέρα με τη μέρα, όπως ο λοχίας. Ελέγχει τις αναλλοίωτες
// (κανένας σε δύο θέσεις, κανένας κανόνας δεν παραβαίνεται σιωπηλά, καμία κενή θέση που γέμιζε) και ότι το μοίρασμα μένει δίκαιο:
// στην ήσυχη προσομοίωση (ίδιοι στρατιώτες, χωρίς άδειες) οι διαφορές είναι μικρές· στη φορτωμένη (άδειες, ιατρικά, Σ.Ι., πόστα, νέοι,
// όσοι φεύγουν, θέσεις με το χέρι) όλοι παίρνουν περίπου όσα τους αναλογούν. Μόνο φανταστικά ονόματα.
// One part of the duty-fuzz*.test.ts files (split so the parts run in parallel; same simulations and checks; the
// shared checks are in duty-fuzz-shared.ts). duty-sim numbers new services with one counter per module: idsFrom starts
// it where the single file had it before this part, so every simulation is the same as before the split.
import { beforeAll, describe } from 'vitest';
import { idsFrom } from './duty-sim';
import { BUSY_CASES, BUSY_TITLE, busyCase } from './duty-fuzz-shared';

beforeAll(() => idsFrom(8));

describe(BUSY_TITLE, () => {
  for (const [name, o] of BUSY_CASES.slice(0, 7)) busyCase(name, o);
});
