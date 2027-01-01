// The inside of a bed and of a φοριαμός on the drawing.
//
// Purpose: `ROOM_LOOK` (how the tool draws each kind) and `roomRender` = the one `renderItem` of the θάλαμοι.
// Does NOT: place a piece (shared/ui/plan) or know about people: the words of a place come from `faceOf` (model/faces.ts).
// Owner layer: renderer/pages/rooms. Why: the card, the room, the drawing and the layouts use one shape.
// Covering test: test/rooms-screen.test.ts.
import type { ReactNode } from 'react';
import type { RoomItem } from '../../../../core/model/roomPlan';
import { isBed, isLock, newSlots, ROOM_PIECES, slotCode } from '../../../../core/rooms/pieces';
import { cx } from '../../../shared/lib/cx';
import type { PlanLook, RenderItem } from '../../../shared/ui/plan';
import { bedBoxes, lockBoxes, type Box } from '../model/boxes';
import { cut, textWidth, type Face, type FaceOf } from '../model/faces';
import { placeWord, stateWord } from '../model/view';

/** Beds and φοριαμοί draw their own inside. */
export const ROOM_LOOK: Readonly<Record<string, PlanLook>> = Object.fromEntries(
  ROOM_PIECES.map((d): [string, PlanLook] => [
    d.k,
    isBed(d.k) || isLock(d.k) ? 'own' : d.k === 'door' || d.k === 'win' ? (d.k as PlanLook) : 'box',
  ]),
);

// A place with no face (a picture of a layout, an empty drawing): its own words.
const plainFace = (item: RoomItem, i: number): Face => {
  const st = item.slots?.[i]?.st;
  const text = st && isBed(item.k) ? stateWord(st) : placeWord(item, i);
  return { state: st ?? 'free', text, label: text };
};

// About the width of one letter at 12-13px.
const CHAR = 7;
// why 15: the letters «Πολύ μεγάλα» are 2px larger than the 12-13px of the drawing
const fits = (text: string, w: number, h: number) => h >= 15 && text.length * CHAR + 4 <= w;
// A name in capitals is wider, and grows with the size of the letters (--ls, app/styles/base.css).
const NAME_CHAR: Record<string, number> = { n: 9, l: 9.7, xl: 10.4 };
// A name that does not fit takes smaller letters before it is cut (11px in place of 13px: .rp__txt--small).
const SMALL = 11 / 13;
// … and then narrower letters, down to this part of their width.
const NARROW = 0.8;

interface Draw {
  item: RoomItem;
  S: number;
  mini: boolean;
  press: boolean;
  faceOf: FaceOf;
  nameChar: number;
}

// The place itself: a button when the page presses places, with its tip.
function Place({ d, i, face, children }: { d: Draw; i: number; face: Face; children: ReactNode }) {
  // a card has twenty small drawings: no group for each place there
  if (d.mini) return <>{children}</>;
  const press = d.press;
  return (
    <g
      className={cx('rp__place', press && 'rp__place--press')}
      role={press ? 'button' : undefined}
      tabIndex={press ? 0 : undefined}
      aria-label={press ? face.label : undefined}
      data-plan-place={press ? i : undefined}
      data-no-drop={face.state === 'off' || undefined}
      data-tip={face.tip}
    >
      {children}
    </g>
  );
}

const Rect = ({ box, className }: { box: Box; className: string }) => (
  <rect className={className} x={box.x} y={box.y} width={box.w} height={box.h} />
);

function Head({ item, box }: { item: RoomItem; box: Box }) {
  const levels = item.slots?.length ?? 0;
  const letters = levels > 1 && box.h >= 44;
  return (
    <>
      <text className="rp__no" x={box.x + box.w / 2} y={box.y + box.h / 2} dominantBaseline="central">
        {item.no}
      </text>
      {letters && (
        <>
          <text className="rp__level" x={box.x + box.w / 2} y={box.y + 11}>
            {slotCode(item, 0).slice(-1)}
          </text>
          <text className="rp__level" x={box.x + box.w / 2} y={box.y + box.h - 4}>
            {slotCode(item, levels - 1).slice(-1)}
          </text>
        </>
      )}
    </>
  );
}

// Where the short word of «Απόψε» goes: beside a whole name, else under it on a high level, else beside a shorter name
// (the word must not depend on the colour alone). A level too narrow for both shows none; the tip and the label say it.
function tagAt(d: Draw, face: Face, box: Box, upright: boolean): 'right' | 'under' | null {
  if (!face.tag || upright) return null;
  const tag = textWidth(face.tag, CHAR);
  // why 22: the two margins and a gap between the name and the word
  if (textWidth(face.text, d.nameChar) + tag + 22 <= box.w) return 'right';
  if (box.h >= 34 && tag + 12 <= box.w) return 'under';
  // why 6: fewer letters of a name say nothing
  return tag + 6 * d.nameChar + 22 <= box.w ? 'right' : null;
}

// The words on a level; along the piece when it stands upright and that gives more room.
function BedText({ d, face, box }: { d: Draw; face: Face; box: Box }) {
  const across = (d.item.r ?? 0) % 180 === 0;
  const turned = !across && box.h > box.w;
  const [length, height] = turned ? [box.h, box.w] : [box.w, box.h];
  if (height < 15) return null;
  const name = !!face.who;
  const tag = tagAt(d, face, box, turned);
  const room = tag === 'right' && face.tag ? length - textWidth(face.tag, CHAR) - 14 : length;
  const small = name && textWidth(face.text, d.nameChar) > room - 8;
  const text = cut(face.text, room - 8, name ? d.nameChar * (small ? SMALL * NARROW : 1) : CHAR);
  // why 0.95: the estimate of a width can be a little low, and a name must not pass the edge of its bed
  const squeezed = small && textWidth(text, d.nameChar * SMALL) > (room - 8) * 0.95;
  const cx0 = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const x = across ? box.x + 6 : cx0;
  return (
    <>
      <text
        className={cx('rp__txt', name && 'rp__txt--name', small && 'rp__txt--small', !across && 'rp__txt--mid')}
        x={x}
        y={tag === 'under' ? cy - 8 : cy}
        transform={turned ? `rotate(-90 ${cx0} ${cy})` : undefined}
        dominantBaseline="central"
        textLength={squeezed ? room - 9 : undefined}
        lengthAdjust={squeezed ? 'spacingAndGlyphs' : undefined}
      >
        {text}
      </text>
      {tag && (
        <text
          className={cx('rp__tag', tag === 'right' && 'rp__tag--right', tag === 'under' && !across && 'rp__tag--mid')}
          x={tag === 'right' ? box.x + box.w - 6 : x}
          y={tag === 'under' ? cy + 9 : cy}
          dominantBaseline="central"
        >
          {face.tag}
        </text>
      )}
    </>
  );
}

// Levels one under the other, the first on top.
function Bed(d: Draw) {
  const { item, S, mini } = d;
  const { head, levels } = bedBoxes(item, S, mini);
  return (
    <>
      {levels.map((box, i) => {
        const face = d.faceOf(item, i) ?? plainFace(item, i);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a level or a door is its place in the piece
          <Place key={`${item.id}-${i}`} d={d} i={i} face={face}>
            <Rect box={box} className={cx('rp__bed', `rp__bed--${face.state}`, face.lit && 'is-lit')} />
            {!mini && <BedText d={d} face={face} box={box} />}
          </Place>
        );
      })}
      <Rect box={head} className="rp__head" />
      {!mini && <Head item={item} box={head} />}
    </>
  );
}

// The number of a door, the second line under it, and the corner mark of a στέλεχος.
function LockWords({ face, box }: { face: Face; box: Box }) {
  const two = !!face.sub && box.h >= 30 && box.w >= 30;
  // a narrow door keeps the number and leaves out «Φ», the same for every door of that width
  const text = box.w >= 28 && box.h >= 15 ? face.text : face.text.replace(/^Φ/, '');
  if (!fits(text, box.w, box.h)) return null;
  const x = box.x + box.w / 2;
  const y = box.y + box.h / 2;
  return (
    <>
      <text className="rp__code" x={x} y={two ? y - 7 : y} dominantBaseline="central">
        {text}
      </text>
      {two && (
        <text className="rp__sub" x={x} y={y + 8} dominantBaseline="central">
          {face.sub!.length * 6 <= box.w ? face.sub : face.short}
        </text>
      )}
    </>
  );
}

// Doors side by side along the piece; the first door is at its start.
function Lock(d: Draw) {
  const { item, S, mini } = d;
  return (
    <>
      {lockBoxes(item, S).map((box, i) => {
        const face = d.faceOf(item, i) ?? plainFace(item, i);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a level or a door is its place in the piece
          <Place key={`${item.id}-${i}`} d={d} i={i} face={face}>
            <Rect box={box} className={cx('rp__lock', `rp__lock--${face.state}`, face.lit && 'is-lit')} />
            {face.mark && <path className="rp__mark" d={`M${box.x + box.w - 9} ${box.y}h9v9z`} />}
            {!mini && <LockWords face={face} box={box} />}
          </Place>
        );
      })}
    </>
  );
}

/**
 * The inside of a piece of a θάλαμος. Keep the result stable (module level or memo): the drawing tool redraws the
 * pieces when it changes.
 * @param o.mini - a small picture with no text
 * @param o.faceOf - what each place shows (default: «άνω» / «κάτω», «Φ7», «Χαλασμένο»)
 * @param o.press - the places are buttons (`PlanView` `onPlace`)
 * @param o.bad - pieces drawn red (a number used twice)
 */
export function roomRender(
  o: { mini?: boolean; faceOf?: FaceOf; press?: boolean; bad?: readonly string[] } = {},
): RenderItem<RoomItem> {
  const faceOf = o.faceOf ?? (() => undefined);
  return (item, S) => {
    const Inside = isBed(item.k) ? Bed : Lock;
    // a picture in the list of pieces has no id and no places: draw its empty places, with no words
    const shown = item.slots?.length ? item : { ...item, slots: newSlots(item.k) };
    const letters = typeof document === 'undefined' ? '' : document.documentElement.dataset?.letters;
    return (
      <>
        <Inside
          item={shown}
          S={S}
          mini={!!o.mini || !item.id}
          press={!!o.press}
          faceOf={faceOf}
          nameChar={NAME_CHAR[letters || 'l'] ?? 9.7}
        />
        {o.bad?.includes(item.id) && <rect className="rp__bad" width={item.w * S} height={item.h * S} />}
      </>
    );
  };
}
