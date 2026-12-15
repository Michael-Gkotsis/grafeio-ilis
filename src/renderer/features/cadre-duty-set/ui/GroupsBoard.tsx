// The part «Ομάδες» of Στελέχη › Υπηρεσίες (PR 2.35, Michael 12/12: M-18 M-22 M-23).
// Purpose: `GroupsBoard` shows «Όλα τα στελέχη» and one column for each group. A member goes into a group by a drag, or
//   without a mouse with the menu «Βάλ' τον στην ομάδα…» of his row; «×» takes him out; «+ Νέα ομάδα» makes a group.
//   One member can be in many groups («σε 2 ομάδες»). Every change is ONE command, ONE undo.
// Does NOT: edit the services and the limits of a group (the part «Όρια») or judge who may do a duty.
// Owner layer: renderer/features/cadre-duty-set. Why: the settings card had a tick list per group only (PR 2.18); the
//   sergeant wants to see all groups at once and move people between them (the touchpad of the Atom PC has the menu).
// Covering test: test/pr235-groups-board.test.ts.
import { useState, type DragEvent } from 'react';
import { Writable } from '../../../shared/model';
import { Badge, Button, MoreMenu } from '../../../shared/ui';
import { multiText, type BoardGroup, type BoardMember } from '../model/boardView';
import { useBoard } from '../model/useBoard';

type BoardModel = ReturnType<typeof useBoard>;

/** The menu of a member in «Όλα τα στελέχη»: the groups he is not in yet. */
function PutMenu({ m, member, groups }: { m: BoardModel; member: BoardMember; groups: BoardGroup[] }) {
  const free = groups.filter((g) => !g.members.some((x) => x.id === member.id));
  return (
    <MoreMenu
      small={true}
      label="Βάλ' τον στην ομάδα…"
      name={"Βάλ' τον στην ομάδα: " + member.name}
      sections={[
        {
          key: 'put',
          rows: free.length
            ? free.map((g) => ({ key: g.id, label: g.name, onClick: () => m.join(member.id, g.id) }))
            : [{ key: 'none', label: 'Είναι σε όλες τις ομάδες', onClick: () => undefined, disabled: true }],
        },
      ]}
    />
  );
}

/** One member of the column «Όλα τα στελέχη»: draggable, with the menu. */
function AllRow({ m, member, groups }: { m: BoardModel; member: BoardMember; groups: BoardGroup[] }) {
  return (
    <li
      className="cdboard__member"
      draggable={true}
      onDragStart={(e: DragEvent<HTMLLIElement>) => {
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', member.id);
      }}
    >
      <span className="cdboard__name">
        {member.name}
        {member.groups > 1 && <small className="muted"> · {multiText(member.groups)}</small>}
      </span>
      <PutMenu m={m} member={member} groups={groups} />
    </li>
  );
}

/** One group column: a drop place, its members with «×». */
function GroupColumn({ m, g }: { m: BoardModel; g: BoardGroup }) {
  const [over, setOver] = useState(false);
  return (
    <section
      className={'cdboard__col' + (over ? ' is-over' : '')}
      aria-label={'Ομάδα ' + g.name}
      data-group={g.id}
      onDragOver={(e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        setOver(false);
        const cid = e.dataTransfer.getData('text/plain');
        if (cid && !g.members.some((x) => x.id === cid)) m.join(cid, g.id);
      }}
    >
      <h3 className="cdboard__title">
        {g.name} <small className="muted">{g.limit}</small>
      </h3>
      <ul className="cdboard__list">
        {g.members.map((x) => (
          <li key={x.id} className="cdboard__member">
            <span className="cdboard__name">
              {x.name}
              {x.groups > 1 && (
                <>
                  {' '}
                  <Badge tone="info">{multiText(x.groups)}</Badge>
                </>
              )}
            </span>
            <Writable>
              <Button
                size="sm"
                variant="ghost"
                aria-label={'Βγάλ’ τον από την ομάδα ' + g.name + ': ' + x.name}
                data-tip="Βγάλ’ τον από την ομάδα"
                onClick={() => m.leave(x.id, g.id)}
              >
                ×
              </Button>
            </Writable>
          </li>
        ))}
      </ul>
      {!g.members.length && <p className="note cdboard__hint">⇣ σύρε εδώ</p>}
    </section>
  );
}

/** «+ Νέα ομάδα»: asks the name, then makes the group. */
function NewGroup({ m }: { m: BoardModel }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const make = async () => {
    if (await m.newGroup(name)) {
      setName('');
      setOpen(false);
    }
  };
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        + Νέα ομάδα
      </Button>
    );
  return (
    <span className="cdboard__new">
      <input
        className="ui-input"
        aria-label="Όνομα νέας ομάδας"
        placeholder="π.χ. ΑΥΔΜ, Πύλη"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && make()}
      />
      <Button disabled={!name.trim()} why="Γράψε το όνομα" onClick={make}>
        Φτιάξε την
      </Button>
      <Button variant="outline" onClick={() => setOpen(false)}>
        Άκυρο
      </Button>
    </span>
  );
}

/** The board: «Όλα τα στελέχη», the groups and «+ Νέα ομάδα». */
export function GroupsBoard() {
  const m = useBoard();
  const { all, groups } = m.board;
  return (
    <div className="stack" data-groups-board="">
      <p className="note" style={{ margin: 0 }}>
        Σύρε ένα στέλεχος από τα «Όλα τα στελέχη» σε μια ομάδα. Χωρίς μυς: πάτα «Βάλ' τον στην ομάδα…» στη γραμμή του.
        Ένα στέλεχος μπορεί να είναι σε πολλές ομάδες· οι υπηρεσίες του μετρούν μαζί στο ίδιο όριο. Τις υπηρεσίες και τα
        όρια κάθε ομάδας τα αλλάζεις στα «Όρια».
      </p>
      <div className="cdboard">
        <section className="cdboard__col cdboard__col--all" aria-label="Όλα τα στελέχη">
          <h3 className="cdboard__title">Όλα τα στελέχη</h3>
          {all.length ? (
            <ul className="cdboard__list">
              {all.map((x) => (
                <AllRow key={x.id} m={m} member={x} groups={groups} />
              ))}
            </ul>
          ) : (
            <p className="note">Δεν υπάρχουν στελέχη σε δύναμη.</p>
          )}
        </section>
        {groups.map((g) => (
          <GroupColumn key={g.id} m={m} g={g} />
        ))}
      </div>
      <Writable>
        <div>
          <NewGroup m={m} />
        </div>
      </Writable>
    </div>
  );
}
