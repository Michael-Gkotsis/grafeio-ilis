// The side panel of the designer: what you can change in the selected piece.
// Purpose: `ItemPanel` shows the controls for a text line (size, style, alignment), a picture (file, height, alignment,
//   place, colour), the place/date line or a gap, and the buttons that move the piece to another box or place.
// Does NOT: save (it calls `edit.edit`, `edit.del`, `edit.step`).
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts DesignTab `panel`, Thumb, HeightCtl).
// Covering test: test/screens-settings-guide.test.ts.
import { useEffect, useState, type CSSProperties } from 'react';
import { IMG_H, TEXT_SZ, type DocHead, type HeadAl, type HeadItem } from '../../../../core/forms/docHead';
import { useWordSample } from '../../../shared/model';
import { Button, Segmented, Select, ValueText } from '../../../shared/ui';
import { HEAD_AL, cm, itemTitle, roundHeight } from '../model/headsView';
import { useHeadImg } from '../model/useHeadImg';
import type { HeadEdit } from '../model/useZonesEdit';

type Img = Extract<HeadItem, { k: 'img' }>;
type Txt = Extract<HeadItem, { k: 'text' }>;
const STACK: CSSProperties = { gap: '10px' };

/** The small picture of a picture piece. */
function Thumb({ id }: { id: string }) {
  const src = useHeadImg(id);
  return <span className="hd-thumb">{src ? <img src={src} alt="" /> : ''}</span>;
}

/** Height in cm: a slider and a number; written when the slider is released or the number is finished. */
function HeightCtl({ value, onCommit }: { value: number; onCommit: (h: number) => void }) {
  const [v, setV] = useState(value);
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => setV(value), [value]);
  const done = (n: number) => {
    const h = roundHeight(n);
    setV(h);
    if (h !== value) onCommit(h);
  };
  return (
    <span className="hd-hgt">
      <input
        type="range"
        aria-label="Ύψος σε εκατοστά"
        min={IMG_H.min}
        max={IMG_H.max}
        step="0.1"
        value={v}
        onChange={(e) => setV(+e.target.value)}
        onPointerUp={() => done(v)}
        onKeyUp={() => done(v)}
        onBlur={() => done(v)}
      />
      <input
        className="ui-input hd-hgt__n"
        inputMode="decimal"
        aria-label="Ύψος (εκ.)"
        value={txt ?? cm(v)}
        onFocus={(e) => {
          setTxt(String(v).replace('.', ','));
          e.target.select();
        }}
        onChange={(e) => setTxt(e.target.value)}
        onBlur={() => {
          if (txt !== null) done(Number.parseFloat(txt.replace(',', '.')));
          setTxt(null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </span>
  );
}

/** The four buttons that move the selected piece. */
function Nudge({ head, edit }: { head: DocHead; edit: HeadEdit }) {
  const { pick, step } = edit;
  return (
    <div className="hd-nudge">
      <span className="muted">Μετακίνηση</span>
      <Button
        size="sm"
        variant="outline"
        aria-label="Στο προηγούμενο κουτί"
        data-tip="Στο κουτί αριστερά"
        disabled={!pick || pick[0] === 0}
        onClick={() => step('l')}
      >
        ←
      </Button>
      <Button
        size="sm"
        variant="outline"
        aria-label="Πάνω"
        data-tip="Πιο πάνω"
        disabled={!pick || pick[1] === 0}
        onClick={() => step('u')}
      >
        ↑
      </Button>
      <Button
        size="sm"
        variant="outline"
        aria-label="Κάτω"
        data-tip="Πιο κάτω"
        disabled={!pick || pick[1] >= head.z[pick[0]].length - 1}
        onClick={() => step('d')}
      >
        ↓
      </Button>
      <Button
        size="sm"
        variant="outline"
        aria-label="Στο επόμενο κουτί"
        data-tip="Στο κουτί δεξιά"
        disabled={!pick || pick[0] === 2}
        onClick={() => step('r')}
      >
        →
      </Button>
    </div>
  );
}

/** A style switch (bold, italic, underline) of a text line. */
function StyleSwitch(p: {
  on: boolean | undefined;
  k: 'b' | 'i' | 'u';
  text: string;
  tip: string;
  style: CSSProperties;
  edit: HeadEdit;
}) {
  const { on, k, text, tip, style, edit } = p;
  return (
    <Button
      size="sm"
      variant={on ? 'default' : 'outline'}
      aria-pressed={!!on}
      aria-label={tip}
      data-tip={tip}
      style={style}
      onClick={() => edit.edit({ [k]: on ? undefined : true } as Partial<HeadItem>, tip.toLowerCase())}
    >
      {text}
    </Button>
  );
}

/** The alignment row, for a text line and a picture. */
function AlignRow({ al, what, edit }: { al: HeadAl | undefined; what: string; edit: HeadEdit }) {
  return (
    <div className="hd-row">
      <span className="hd-row__l">Στοίχιση</span>
      <Segmented
        small={true}
        label="Στοίχιση"
        value={al || 'l'}
        onChange={(v: HeadAl) => edit.edit({ al: v } as Partial<HeadItem>, what)}
        items={HEAD_AL}
      />
    </div>
  );
}

/**
 * The text of a line, with the list of values after «{{». It writes when the person leaves the field, so one line of
 * text is one entry in the history, not one for each letter (PC.1b).
 */
function TextField({ item, edit }: { item: Txt; edit: HeadEdit }) {
  const sample = useWordSample();
  const [draft, setDraft] = useState(item.t);
  useEffect(() => setDraft(item.t), [item.t]);
  const done = () => draft !== item.t && edit.edit({ t: draft } as Partial<HeadItem>, 'κείμενο');
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only catches the focus leaving the field and Enter
    <div className="hd-row hd-row--text" onBlur={done} onKeyDown={(e) => e.key === 'Enter' && done()}>
      <span className="hd-row__l">Κείμενο</span>
      <ValueText
        id="hd-text"
        label="Κείμενο της γραμμής"
        value={draft}
        onChange={setDraft}
        sample={sample}
        placeholder="γράψε εδώ"
        autoFocus={!item.t}
      />
    </div>
  );
}

/** Controls of a text line. */
function TextPanel({ item, head, edit }: { item: Txt; head: DocHead; edit: HeadEdit }) {
  return (
    <div className="stack" style={STACK}>
      <TextField item={item} edit={edit} />
      <div className="hd-row">
        <span className="hd-row__l">Μέγεθος</span>
        <Select
          className="ui-select"
          aria-label="Μέγεθος γραμμάτων"
          value={item.sz ? String(item.sz) : ''}
          onChange={(e: { target: { value: string } }) =>
            edit.edit({ sz: e.target.value ? +e.target.value : undefined } as Partial<HeadItem>, 'μέγεθος')
          }
        >
          <option value="">Αρχικό</option>
          {TEXT_SZ.map((n) => (
            <option key={n} value={String(n)}>
              {n}
            </option>
          ))}
        </Select>
        <span className="hd-sty">
          <StyleSwitch on={item.b} k="b" text="Β" tip="Έντονα" style={{ fontWeight: 800 }} edit={edit} />
          <StyleSwitch
            on={item.i}
            k="i"
            text="Π"
            tip="Πλάγια"
            style={{ fontStyle: 'italic', fontFamily: 'Georgia,serif' }}
            edit={edit}
          />
          <StyleSwitch
            on={item.u}
            k="u"
            text="Υ"
            tip="Υπογράμμιση"
            style={{ textDecoration: 'underline' }}
            edit={edit}
          />
        </span>
      </div>
      <AlignRow al={item.al} what="στοίχιση" edit={edit} />
      <Nudge head={head} edit={edit} />
      <div>
        <Button size="sm" variant="outline" onClick={edit.del}>
          Σβήσε τη γραμμή
        </Button>
      </div>
    </div>
  );
}

/** Controls of a picture. */
function PicturePanel({ item, head, edit }: { item: Img; head: DocHead; edit: HeadEdit }) {
  return (
    <div className="stack" style={STACK}>
      <div className="hd-imgrow">
        <Thumb id={item.id} />
        <div>
          <b>{item.id ? 'Εικόνα' : 'Δεν έχεις διαλέξει εικόνα'}</b>
          <small className="muted" style={{ display: 'block' }}>
            {item.id ? 'μικραίνει μόνη της στο αποθήκευμα' : 'PNG ή JPG'}
          </small>
        </div>
      </div>
      <div className="toolbar" style={{ margin: 0 }}>
        <Button size="sm" variant="outline" onClick={edit.otherImg}>
          {item.id ? 'Άλλη εικόνα…' : 'Διάλεξε εικόνα…'}
        </Button>
        <Button size="sm" variant="outline" onClick={edit.del}>
          Σβήσε
        </Button>
      </div>
      <div className="hd-row">
        <span className="hd-row__l">Ύψος</span>
        <HeightCtl value={item.h} onCommit={(h) => edit.edit({ h } as Partial<HeadItem>, 'ύψος εικόνας ' + cm(h))} />
      </div>
      <AlignRow al={item.al} what="στοίχιση εικόνας" edit={edit} />
      <div className="hd-row">
        <span className="hd-row__l">Θέση</span>
        <Segmented
          small={true}
          label="Θέση"
          value={item.side ? 'side' : 'top'}
          onChange={(v: string) =>
            edit.edit({ side: v === 'side' ? true : undefined } as Partial<HeadItem>, 'θέση εικόνας')
          }
          items={[
            { value: 'top', label: 'Πάνω' },
            { value: 'side', label: 'Δίπλα' },
          ]}
        />
      </div>
      <div className="hd-row">
        <span className="hd-row__l">Χρώμα</span>
        <Segmented
          small={true}
          label="Χρώμα"
          value={item.gray ? 'gray' : 'same'}
          onChange={(v: string) =>
            edit.edit({ gray: v === 'gray' ? true : undefined } as Partial<HeadItem>, 'χρώμα εικόνας')
          }
          items={[
            { value: 'same', label: 'Ίδια' },
            { value: 'gray', label: 'Ασπρόμαυρη' },
          ]}
        />
      </div>
      <Nudge head={head} edit={edit} />
    </div>
  );
}

/** The place/date line and the gap: only a note, the move buttons and delete. */
function PlainPanel({ note, head, edit }: { note: string; head: DocHead; edit: HeadEdit }) {
  return (
    <div className="stack" style={STACK}>
      <p className="note" style={{ margin: 0 }}>
        {note}
      </p>
      <Nudge head={head} edit={edit} />
      <div>
        <Button size="sm" variant="outline" onClick={edit.del}>
          Σβήσε
        </Button>
      </div>
    </div>
  );
}

/** The panel for the selected piece of `head`. */
export function ItemPanel({ head, edit }: { head: DocHead; edit: HeadEdit }) {
  const { item } = edit;
  return (
    <aside className="hd-panel" aria-label="Επιλεγμένο κομμάτι">
      <b className="hd-panel__t">{itemTitle(item)}</b>
      {!item ? (
        <p className="note" style={{ margin: 0 }}>
          Πάτα ένα κομμάτι για να το αλλάξεις εδώ. Μετά το μετακινείς με τα βελάκια «Μετακίνηση» ή το σέρνεις.
        </p>
      ) : item.k === 'text' ? (
        <TextPanel item={item} head={head} edit={edit} />
      ) : item.k === 'img' ? (
        <PicturePanel item={item} head={head} edit={edit} />
      ) : item.k === 'date' ? (
        <PlainPanel
          note="Βγαίνει ο τόπος και η ημερομηνία του κάθε εγγράφου, όπως έχει το καθένα. Δεν έχει επιλογές."
          head={head}
          edit={edit}
        />
      ) : (
        <PlainPanel note="Κενή γραμμή: αφήνει λίγο χώρο." head={head} edit={edit} />
      )}
    </aside>
  );
}
