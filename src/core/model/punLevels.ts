// The stored shape of the unit's changes to the days a commander gives (`Settings.punLevels`).
//
// Purpose: the types only, so that `model/settings.ts` needs nothing above the model.
// Does NOT: hold the law or read a stored value (core/statuses/punLevels.ts does).
// Owner layer: core/model. Why: an import cycle through `leaves/sets` otherwise.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-levels.test.ts.

/** `t42` = στελέχη and ΕΠΟΠ, `t43` = στρατιώτες and ΟΒΑ. */
export type PunTable = 't42' | 't43';
/** A level of command (`PUN_LEVELS`). */
export type PunLevelId = 'dim' | 'ypo' | 'any' | 'monk' | 'mona' | 'syg' | 'tax' | 'som' | 'str';
/**
 * [first, κράτηση, φυλάκιση] in days; first = περιορισμός (table 42) or στέρηση εξόδου (table 43). 0 = this commander
 * does not give it; null = no number, no warning.
 */
export type PunNums = [number | null, number | null, number | null];
/** Only the rows that differ from the law. */
export type PunLevelChanges = Partial<Record<PunTable, Partial<Record<PunLevelId, PunNums>>>>;
