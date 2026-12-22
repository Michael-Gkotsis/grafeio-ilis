// The three words of the bar for a definition, in one list.
import type { TableDef } from '../../src/core/tableview';
import { filterWords, rowWords, sortWords } from '../../src/renderer/pages/tableview/model/barWords';
import type { AppState } from '../../src/shared/domain';

export const barWordsOf = (s: AppState, def: TableDef): string[] => [
  rowWords(def, false),
  sortWords(s, def),
  filterWords(def),
];
