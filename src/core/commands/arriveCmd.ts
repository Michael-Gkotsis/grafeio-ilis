// The shape of the command `arriveFrom` (L3.7), part of the `Command` union in types.ts.
//
// Purpose: `ArriveCmd`: a soldier of another office comes into the strength of THIS office on a day.
// Does NOT: contain logic (handlers/arriveFrom.ts). Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-office-move.test.ts.
import type { ISODate } from '../lib/dates';
import type { CardIn } from '../people/officeCard';
import type { CarriedValue } from '../people/ownTake';

/**
 * `arriveFrom`: `person` = his card from the office `fromName` (`cardOf`), `on` = the day he arrives (his `inOn`: the ΗΚΑΙ
 * «1. ΕΓΓΡΑΦΕΣ» names him that day). `seconded` = he serves here for a time (`to` empty = no end): he is marked «Αποσπασμένος»; with `to` he
 * also gets a planned «out» move («ΛΗΞΗ ΑΠΟΣΠΑΣΗΣ») on the day after `to`.
 * `own` = the values of his own fields; it is NOT inside `person`, which an older version copies into his record whole.
 * The command is ONLY the inner command of an order of the office above.
 */
export type ArriveCmd = {
  t: 'arriveFrom';
  person: CardIn;
  on: ISODate;
  fromName: string;
  seconded?: { from: string; to?: ISODate };
  own?: CarriedValue[];
};
