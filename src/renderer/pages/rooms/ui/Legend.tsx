// The keys of the colours of the φοριαμοί.
//
// Purpose: `Legend`. Does NOT: colour anything (rooms.css). Owner layer: renderer/pages/rooms.
// Covering test: test/rooms-people.test.ts.
const KEYS = [
  ['take', 'Φοριαμός ενός'],
  ['share', 'Κοινός'],
  ['cadre', 'Και στέλεχος'],
  ['free', 'Ελεύθερος'],
] as const;

/** @param cadre - false in a θάλαμος of στελέχη: there a στέλεχος has no mark of his own */
export function Legend({ cadre = true }: { cadre?: boolean }) {
  return (
    <ul className="rooms__legend">
      {KEYS.filter(([k]) => cadre || k !== 'cadre').map(([k, word]) => (
        <li key={k}>
          <svg width="16" height="16" aria-hidden="true">
            <rect className={`rp__lock rp__lock--${k}`} x="1" y="1" width="14" height="14" />
            {k === 'cadre' && <path className="rp__mark" d="M8 1h7v7z" />}
          </svg>
          {word}
        </li>
      ))}
    </ul>
  );
}
