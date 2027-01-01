// Four of the five answers of the panel «what goes here» of the screen «Χάρτης…».
//
// Purpose: `SeatForm` (a person of a service seat: service, part of the person, one seat per cell), `CadreForm` (the cadre member of a
//   cadre duty), `TextForm` (a text
//   with the day in it) and `NoneForm` (out of the map). The fourth answer, a person of a name list, is ListForm.tsx.
// Does NOT: hold state (model/usePanel.ts does) or change the draft: each form calls `apply` with the cells it made.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585, `SelPanel`); one component per answer keeps each one short.
// Covering test: test/cell-map-screen.test.ts (render and the dialog flow in jsdom).
import { isPlacePart } from '../../../../core/excel-in/cellMapBeds';
import { useMemo } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import { dmy } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { SEAT_PARTS, mapText, type MapSlot, type SeatPart } from '../../../../core/excel-in/cellMap';
import { PART_LABEL, svcCaption, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { SEAT_WORDS, hasSeatWord, seatText } from '../../../../core/excel-in/cellMapSeatWords';
import { TEXT_WORDS } from '../../../../core/forms/textWords';
import type { Phase } from '../../../../core/model/duty';
import { oldKey, permsOf } from '../../../../core/excel-in/cellMapOldIndex';
import { useStore, useWordSample } from '../../../shared/model';
import { Alert, Button, Select, ValueText, type ValueEvent } from '../../../shared/ui';
import { comboSlot } from '../model/combo';
import { useHours, hoursFields } from '../model/useHours';
import type { Panel } from '../model/usePanel';
import { HoursField } from './HoursField';
import { PartField } from './PartField';

/** Puts `add` into the map and takes the cells `drop` out. */
export type Apply = (add: MapSlot[], drop?: string[]) => void;

const cellsText = (n: number) => (n === 1 ? 'στο κελί' : 'στα ' + n + ' κελιά');

/** The parts of a seat; «Κρεβάτι» / «Φοριαμός» only with a κάτοψη, or when the cell has one already. */
const seatOptions = (places: boolean, part: SeatPart) =>
  SEAT_PARTS.filter((p) => places || p === part || !isPlacePart(p)).map((p) => ({ value: p, label: PART_LABEL[p] }));

/** A person of a service seat: the service, the part of the person and the seat of every selected cell. */
export function SeatForm({ panel, svcs, apply, date }: { panel: Panel; svcs: SvcOpt[]; apply: Apply; date: ISODate }) {
  const places = !!useStore().state.roomPlans?.length;
  if (!svcs.length)
    return (
      <Alert tone="warn">
        <span>Το έντυπο δεν έχει ενεργές υπηρεσίες. Φτιάξε τες στις Υπηρεσίες › Ρύθμιση.</span>
      </Alert>
    );
  const { seatsPicked, dup, part, combo } = panel;
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-svc">
          Υπηρεσία της εφαρμογής
        </label>
        <Select
          id="cm-svc"
          className="ui-input"
          value={panel.svc}
          onChange={(e: ValueEvent) => panel.setSvc(e.target.value)}
        >
          {svcs.map((svc) => (
            <option key={svc.value} value={svc.value}>
              {svcCaption(svc)}
            </option>
          ))}
        </Select>
      </div>
      <PartField
        id="cm-part"
        options={seatOptions(places, part)}
        part={part}
        onPart={(p) => panel.setPart(p as SeatPart)}
        combo={combo}
        onCombo={panel.setCombo}
        date={date}
        seat={panel.seatOf(panel.refs[0], 0)}
      />
      <div className="cmap__seats">
        {panel.refs.map((ref, i) => (
          <div key={ref} className="cmap__seat">
            <label htmlFor={'cm-seat-' + ref}>{ref}</label>
            <Select
              id={'cm-seat-' + ref}
              className="ui-input"
              aria-label={'Θέση για το κελί ' + ref}
              value={panel.seatOf(ref, i)}
              onChange={(e: ValueEvent) => panel.pickSeat(ref, e.target.value)}
            >
              <option value="">Καμία θέση</option>
              {panel.choices.map((seat) => (
                <option key={seat.k} value={seat.k}>
                  {(seat.done ? '✓ ' : '') + seat.label}
                </option>
              ))}
            </Select>
          </div>
        ))}
      </div>
      <div className="cmap__put">
        <Button
          disabled={!seatsPicked.length || dup}
          why={dup ? 'Η ίδια θέση είναι σε δύο κελιά' : !seatsPicked.length ? 'Διάλεξε θέση' : undefined}
          onClick={() =>
            apply(seatsPicked.map((x): MapSlot => comboSlot({ ref: x.ref, t: 'seat', k: x.k, part }, combo)))
          }
        >
          Βάλε {cellsText(seatsPicked.length)}
        </Button>
      </div>
    </div>
  );
}

/**
 * The cadre member on a cadre duty of the day (ΑΥΔΜ, ΕΕΑΣ…): the duty and the part of the person. Nobody on the duty that
 * day: the cell goes out empty.
 */
export function CadreForm({
  panel,
  cadre,
  apply,
  date,
}: {
  panel: Panel;
  cadre: { value: string; label: string }[];
  apply: Apply;
  date: ISODate;
}) {
  const places = !!useStore().state.roomPlans?.length;
  if (!cadre.length)
    return (
      <Alert tone="warn">
        <span>Δεν υπάρχουν υπηρεσίες στελεχών. Φτιάξε τες στα Στελέχη › Υπηρεσίες στελεχών.</span>
      </Alert>
    );
  const { refs, part, cdSvc, combo } = panel;
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-cd">
          Υπηρεσία στελέχους
        </label>
        <Select
          id="cm-cd"
          className="ui-input"
          value={cdSvc}
          onChange={(e: ValueEvent) => panel.setCdSvc(e.target.value)}
        >
          {cadre.map((svc) => (
            <option key={svc.value} value={svc.value}>
              {svc.label}
            </option>
          ))}
        </Select>
      </div>
      <PartField
        id="cm-cd-part"
        options={seatOptions(places, part)}
        part={part}
        onPart={(p) => panel.setPart(p as SeatPart)}
        combo={combo}
        onCombo={panel.setCombo}
        date={date}
        cadre
        cadreSvc={cdSvc.replace(/^cd:/, '')}
      />
      <p className="tm__help">Αν κανείς δεν έχει την υπηρεσία εκείνη τη μέρα, το κελί μένει άδειο.</p>
      <div className="cmap__put">
        <Button
          disabled={!cdSvc}
          why="Διάλεξε υπηρεσία"
          onClick={() => apply(refs.map((ref): MapSlot => comboSlot({ ref, t: 'seat', k: cdSvc, part }, combo)))}
        >
          Βάλε {cellsText(refs.length)}
        </Button>
      </div>
    </div>
  );
}

/** What a «Κείμενο» cell of a services map needs for the seat words (PC.2): the form, its seats, the cells of the draft. */
export interface TextSeat {
  phase: Phase;
  seats: { k: string; label: string }[];
  slots: MapSlot[];
  /** The text the file has in the first cell. */
  oldText: string;
}

/** A text with the day in it; the buttons add a word that the app changes to the date or the weekday. */
export function TextForm({ panel, date, apply, seat }: { panel: Panel; date: ISODate; apply: Apply; seat?: TextSeat }) {
  const { state } = useStore();
  const { text, refs, first } = panel;
  const old = seat?.oldText || '';
  const h = useHours(first, seat?.slots || [], refs[0], old);
  const words = seat ? [...TEXT_WORDS, ...SEAT_WORDS] : TEXT_WORDS;
  const extra = seat ? hoursFields(text, h.hours) : {};
  const fields = (): MapSlot[] => refs.map((ref): MapSlot => ({ ref, t: 'text', text: text.trim(), ...extra }));
  const phaseOf = seat?.phase || state.settings.phase;
  // the chip of a seat word shows its value for the seat chosen below
  const chipSample = (w: string) =>
    hasSeatWord(w) && h.hours.k
      ? seatText(
          { text: w, k: h.hours.k, hf: h.hours.hf, hs: h.hours.hs, ...(h.hours.hn ? { hn: true as const } : {}) },
          state.settings,
          phaseOf,
        )
      : sample(w);
  const made = seatText({ text, ...extra }, state.settings, phaseOf);
  const sample = useWordSample(date);
  // PR 2.15: the text is the name of the permanent person of a post: «Μόνιμη θέση…» makes the cell follow the post
  const perms = useMemo(() => permsOf(state), [state.settings.fixed, state.people, state.gone]);
  const perm = perms.get(oldKey(text));
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-txt">
          Κείμενο{refs.length > 1 ? ' (το ίδιο σε κάθε κελί)' : ''}
        </label>
        <ValueText
          id="cm-txt"
          label="Κείμενο"
          value={text}
          onChange={panel.setText}
          sample={chipSample}
          words={words}
          placeholder="π.χ. ΕΞΟΔΟΣ {out}"
        />
      </div>
      {seat && hasSeatWord(text) && (
        <HoursField
          hours={h.hours}
          set={h.set}
          phase={seat.phase}
          seats={seat.seats}
          oldText={old}
          showHours={text.includes('{hours}')}
        />
      )}
      <p className="tm__help">
        Για τις {dmy(date)} θα γράψει: <b>{upper(mapText(made, date, state)) || '(κενό)'}</b>
      </p>
      <div className="cmap__acts cmap__put">
        <Button disabled={!text.trim()} why="Γράψε το κείμενο" onClick={() => apply(fields())}>
          Βάλε
        </Button>
        <Button
          variant="outline"
          data-tip="Η εφαρμογή σβήνει ό,τι γράφει το αρχείο σε αυτό το κελί (π.χ. σταθερό όνομα ή ώρες που δεν ισχύουν)"
          onClick={() => apply(refs.map((ref): MapSlot => ({ ref, t: 'text', text: '' })))}
        >
          Άδειο κελί
        </Button>
        {perm && (
          <Button
            variant="outline"
            data-tip="Το όνομα είναι του μόνιμου ανθρώπου μιας θέσης: το κελί γράφει όποιον έχει τη θέση κάθε μέρα"
            onClick={() => apply(refs.map((ref): MapSlot => ({ ref, t: 'seat', k: perm.k, part: perm.part })))}
          >
            Μόνιμη θέση…
          </Button>
        )}
      </div>
    </div>
  );
}

/** Nothing: the cells leave the map and stay as they are in the file. */
export function NoneForm({ panel, apply }: { panel: Panel; apply: Apply }) {
  return (
    <div className="cmap__form">
      <p className="tm__help">Η εφαρμογή δεν γράφει τίποτα σε αυτά τα κελιά: μένουν όπως είναι στο αρχείο.</p>
      <div className="cmap__put">
        <Button
          variant="outline"
          disabled={!panel.inMap.length && !panel.prop.length}
          why="Τα κελιά δεν είναι στον χάρτη"
          onClick={() => apply([], panel.refs)}
        >
          Βγάλε από τον χάρτη
        </Button>
      </div>
    </div>
  );
}
