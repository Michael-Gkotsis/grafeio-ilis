// What each place of a drawing shows: its words, its state and its name for a press.
//
// Purpose: `facesOf` = one `Face` per level of a bed and door of a φοριαμός.
// Does NOT: draw (ui/pieces.tsx) or colour: `state` is a class name.
// Owner layer: renderer/pages/rooms (pure). Why: the card, the room and the drawing mode read the same places.
// @decision Michael 1/1/2027: a state is never shown by colour alone: a word, a dashed line or a corner mark says it too.
// Covering test: test/rooms-people.test.ts.
import type { RoomItem, RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { isBed, isLock, slotCode } from '../../../../core/rooms/pieces';
import type { Tonight } from '../../../../core/rooms/tonight';
import { liveWho } from '../../../../core/rooms/valid';
import { nightLine, nightState, nightTag, type NightState } from './night';
import { bedName, bedText, first, fullText, personOf } from './people';
import { placeWord, stateWord } from './view';

export type FaceState = 'take' | 'free' | 'off' | 'hold' | 'share' | 'cadre' | NightState;

/** One place as it is shown. */
export interface Face {
  state: FaceState;
  text: string;
  /** The second line of a door («2 άτομα»), and what a narrow door says instead («×2»). */
  sub?: string;
  short?: string;
  /** «Απόψε»: the short word next to the name («Άδεια»). */
  tag?: string;
  /** The name for a press and for assistive tech. */
  label: string;
  tip?: string;
  /** The man on a bed: his name can be dragged. */
  who?: WhoRef;
  /** A corner mark: a στέλεχος is on this door. */
  mark?: boolean;
  /** The place a chosen man can take now. */
  lit?: boolean;
}

export type FaceOf = (item: RoomItem, i: number) => Face | undefined;

type People = Pick<AppState, 'people' | 'cadreList'>;

type Night = (who: WhoRef) => Tonight;

// A man on a bed in «Απόψε»: the colour is where he sleeps, the word next to the name says it too.
function nightFace(face: Face, t: Tonight): Face {
  const line = nightLine(t);
  const label = `${face.label}, ${line}`;
  return { ...face, state: nightState(t), tag: nightTag(t) || undefined, label, tip: `${face.tip}: ${line}` };
}

function bedFace(s: People, item: RoomItem, i: number, live: WhoRef[], plain: boolean, night?: Night): Face {
  const slot = item.slots![i];
  const name = first(bedName({ item, i }));
  if (slot.st) {
    const text = slot.st === 'hold' && slot.txt ? `${stateWord('hold')}: ${slot.txt}` : stateWord(slot.st);
    return { state: slot.st, text, label: `${name}: ${text}`, tip: slot.st === 'hold' ? text : undefined };
  }
  const who = live[0];
  if (!who) return { state: 'free', text: plain ? placeWord(item, i) : 'Ελεύθερο', label: `${name}: ελεύθερο` };
  const person = personOf(s, who);
  const full = fullText(person);
  const face: Face = { state: 'take', text: bedText(person), label: `${name}: ${full}`, tip: full, who };
  return night ? nightFace(face, night(who)) : face;
}

// `own` = a θάλαμος of στελέχη: there a στέλεχος is the usual case and gets no mark.
function lockFace(s: People, item: RoomItem, i: number, live: WhoRef[], plain: boolean, own: boolean): Face {
  const st = item.slots![i].st;
  const code = slotCode(item, i);
  if (st)
    return {
      state: st,
      text: code,
      sub: st === 'off' ? 'χαλασμ.' : 'κρατημ.',
      short: st === 'off' ? '✕' : 'κρ.',
      label: `Φοριαμός ${code}: ${stateWord(st)}`,
    };
  if (plain) return { state: 'free', text: code, label: `Φοριαμός ${code}` };
  const cadre = !own && live.some((w) => w.startsWith('c:'));
  const state = !live.length ? 'free' : cadre ? 'cadre' : live.length > 1 ? 'share' : 'take';
  const names = live.map((w) => fullText(personOf(s, w)));
  const count = live.length > 1 ? `${live.length} άτομα` : cadre ? 'στέλεχος' : undefined;
  return {
    state,
    text: code,
    sub: count,
    short: live.length > 1 ? `×${live.length}` : cadre ? 'στ.' : undefined,
    label: `Φοριαμός ${code}: ${names.join(', ') || 'ελεύθερος'}`,
    tip: names.join(', ') || undefined,
    mark: cadre,
  };
}

/**
 * The faces of a plan.
 * @param o.plain - the drawing mode: a free bed says its level, a φοριαμός only its number
 * @param o.night - «Απόψε»: the beds show where each man sleeps that night; the φοριαμοί do not change
 * @param o.lit - true for a place that a chosen man can take now
 */
export function facesOf(
  s: People,
  plan: RoomPlan,
  o: { plain?: boolean; night?: Night; lit?: (item: RoomItem, i: number, face: Face) => boolean } = {},
): FaceOf {
  const live = liveWho(s);
  const map = new Map<string, Face>();
  for (const item of plan.items) {
    if (!isBed(item.k) && !isLock(item.k)) continue;
    for (const i of (item.slots ?? []).keys()) {
      const here = live(plan, item, i);
      const face = isBed(item.k)
        ? bedFace(s, item, i, here, !!o.plain, o.night)
        : lockFace(s, item, i, here, !!o.plain, plan.kind === 'c');
      map.set(`${item.id}:${i}`, o.lit?.(item, i, face) ? { ...face, lit: true } : face);
    }
  }
  return (item, i) => map.get(`${item.id}:${i}`);
}

// Rough widths of Greek capitals against an average letter: no canvas, so the same in the tests.
const widthOf = (ch: string): number => {
  if (' .,Ι'.includes(ch)) return 0.45;
  if ('ΜΩΦΨ'.includes(ch)) return 1.3;
  return 1;
};

/** The width of a text in average letters. */
export const lettersOf = (text: string): number => [...text].reduce((n, ch) => n + widthOf(ch), 0);

/** About the width of a text in px, at `charPx` for an average letter. */
export const textWidth = (text: string, charPx: number): number => lettersOf(text) * charPx;

/** The text cut with «…» to `px`, at `charPx` for an average letter. */
export function cut(text: string, px: number, charPx: number): string {
  const letters = [...text];
  let left = px / charPx;
  if (lettersOf(text) <= left) return text;
  left -= 1;
  const n = letters.findIndex((ch) => {
    left -= widthOf(ch);
    return left < 0;
  });
  return n < 1 ? '' : letters.slice(0, n).join('').trimEnd() + '…';
}
