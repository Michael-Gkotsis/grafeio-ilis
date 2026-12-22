// The line of a planned rank on the card of a cadre member or a soldier.
//
// Purpose: `RankNextRow`: «Από dd/mm/yyyy: βαθμός» with «Βγάλ' το» (one command, one undo).
// Does NOT: change the rank of today (the card does).
// Owner layer: renderer/features/new-ranks. Covering test: test/ranks-next-screen.test.ts.
import { dmy } from '../../../../core/lib/dates';
import type { RankNext } from '../../../../core/model/person';
import { readRankNext } from '../../../../core/people/rankNext';
import { useStore, Writable } from '../../../shared/model';
import { Button, useToast } from '../../../shared/ui';

/** Two `dl.kv` cells; nothing when the record has no planned rank. */
export function RankNextRow({ who, id, next }: { who: 'c' | 'p'; id: string | number; next?: RankNext }) {
  const { run, undoMark } = useStore();
  const toast = useToast();
  const planned = readRankNext(next);
  if (!planned) return null;
  const remove = async () => {
    if (await run({ t: 'setNewRanks', from: '', rows: [{ who, id, rank: '' }] }, false))
      toast({ text: 'Ο νέος βαθμός βγήκε', actions: [undoMark()] });
  };
  return (
    <>
      <dt>Νέος βαθμός</dt>
      <dd>
        {'Από ' + dmy(planned.from) + ': ' + planned.rank + ' '}
        <Writable>
          <Button variant="outline" size="sm" onClick={remove}>
            Βγάλ' το
          </Button>
        </Writable>
      </dd>
    </>
  );
}
