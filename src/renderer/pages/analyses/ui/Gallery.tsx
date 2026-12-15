// «Νέα ανάλυση»: the ready questions (B1): a row of group chips and the cards, each with a small picture of the user's data.
//
// Purpose: `Gallery` draws the row of the six ready analyses (ReadyCards), the chips («Όλες (34)», «Δύναμη»…) and a card for each question of the chip: its group, the
//   title, the line «Ράβδοι · αυτόν τον μήνα», the small picture and «Άνοιξε ›». A press opens the question in the sentence.
// Does NOT: make the pictures (useGallery.ts asks the worker, one at a time) or change the question (useAnalysis.ts).
// Owner layer: renderer/pages/analyses. Why: the gallery paints at once with empty picture boxes; the pictures arrive
//   one by one. The grid has auto columns: 3 cards in a row at 1366 px, 2 at 1024 px.
// Covering test: test/analyses-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { cardLine, groupWord } from '../model/gallery';
import type { AnalysisModel } from '../model/useAnalysis';
import type { GalleryModel } from '../model/useGallery';
import { MiniPic } from './MiniPic';
import { ReadyCards } from './ReadyCards';

/** The chips and the cards. */
export function Gallery({ m, g }: { m: AnalysisModel; g: GalleryModel }) {
  return (
    <section className="an__gallery" aria-label="Έτοιμες ερωτήσεις">
      <ReadyCards onOpen={m.openReady} />
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling; same as Segmented */}
      <div className="an__gchips" role="group" aria-label="Ομάδες ερωτήσεων">
        {g.chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className={cx('an__gchip', g.pick === c.id && 'is-on')}
            aria-pressed={g.pick === c.id}
            onClick={() => g.setPick(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="an__cards">
        {g.cards.map((q) => (
          <article key={q.id} className="an__card" data-question={q.id}>
            <span className="an__card-group">{groupWord(q.group)}</span>
            <h3 className="an__card-title">{q.title}</h3>
            <p className="an__card-line">{cardLine(q)}</p>
            <MiniPic mini={g.pic(q)} />
            <button
              type="button"
              className="an__card-open"
              aria-label={'Άνοιξε: ' + q.title}
              onClick={() => m.startFrom(q)}
            >
              Άνοιξε ›
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
