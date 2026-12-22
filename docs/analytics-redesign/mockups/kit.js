// Mockup kit of the «Αναλύσεις» redesign (Phase 5). Not app code. All data here is FAKE sample data:
// a unit of 139 soldiers in 8 rooms, December 2026, today = Τρί 22/12/2026.
(function () {
  const DOW = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
  const TODAY = 22;
  const N = 139;
  const two = (n) => String(n).padStart(2, '0');
  const num = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : v);

  // ---- the month, one row for each day
  const starts = [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 2, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 34, 3, 3, 0, 1, 0, 2, 0, 5];
  const ends = [0, 0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 3, 0, 0, 1, 1, 0, 2, 1, 0, 0, 0, 0, 0, 2, 9, 1, 0, 3];
  const exits = { 5: 24, 6: 21, 12: 26, 13: 22, 19: 27, 20: 24, 26: 2, 27: 2 };
  const kol = [1, 1, 1, 2, 2, 1, 1, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const empty = { 6: 1, 13: 2, 20: 1, 24: 2, 25: 5, 26: 4, 27: 4, 28: 3, 29: 3, 30: 2, 31: 6 };
  let leave = 5;
  let back = 0;
  const month = [];
  for (let d = 1; d <= 31; d++) {
    leave += starts[d - 1] - back;
    back = ends[d - 1];
    const dow = new Date(2026, 11, d).getDay();
    const a = leave + (exits[d] || 0);
    const p = N - a - kol[d - 1];
    const e = empty[d] || 0;
    const s = 41 - e;
    month.push({
      id: d, plain: `${DOW[dow]} ${two(d)}/12`, name: `<span class="day">${DOW[dow]}</span>${two(d)}/12`, we: dow === 0 || dow === 6,
      fut: d > TODAY, now: d === TODAY, p, a, k: kol[d - 1], free: p - s, s, e, l: leave, f: starts[d - 1], g: ends[d - 1],
    });
  }

  // ---- the rooms, today and the month so far
  const men = [18, 17, 18, 17, 18, 17, 17, 17];
  const away = [0, 1, 0, 0, 0, 1, 0, 0];
  const duty = [6, 5, 7, 4, 5, 5, 5, 4];
  const duties = [52, 46, 61, 44, 50, 46, 49, 44];
  const wk = [10, 9, 13, 8, 10, 9, 10, 8];
  const abs = [41, 38, 29, 44, 40, 36, 43, 39];
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const one = (i) => ({
    id: 'Θ' + (i + 1), name: 'Θ' + (i + 1), n: men[i], p: men[i] - away[i], k: 0, a: away[i], s: duty[i],
    free: men[i] - away[i] - duty[i], du: duties[i], per: Math.round((duties[i] / men[i]) * 10) / 10, wk: wk[i], ab: abs[i],
  });
  const rooms = men.map((_, i) => one(i));
  const total = {
    id: 'sum', name: 'Σύνολο 8 θαλάμων', sum: true, n: N, p: N - sum(away), k: 0, a: sum(away), s: sum(duty),
    free: N - sum(away) - sum(duty), du: sum(duties), per: Math.round((sum(duties) / N) * 10) / 10, wk: sum(wk), ab: sum(abs),
  };

  const VIEWS = {
    month: {
      name: 'Ο μήνας μέρα με τη μέρα', short: 'Ο μήνας', rowHead: 'Μέρα', rowsWord: 'Μέρες', count: '31 μέρες', cols: '8 από 31',
      period: 'Δεκέμβριος 2026', rows: month,
      sections: [
        { t: 'Δύναμη', of: '3 από 6', cols: [['p', 'Παρόντες'], ['a', 'Απόντες'], ['free', 'Ελεύθεροι']] },
        { t: 'Υπηρεσίες', of: '2 από 8', cols: [['s', 'Σε υπηρεσία'], ['e', 'Κενές θέσεις']] },
        { t: 'Άδειες', of: '3 από 5', cols: [['l', 'Σε άδεια'], ['f', 'Φεύγουν'], ['g', 'Γυρίζουν']] },
      ],
      say: [
        'Σήμερα: <b>137</b> παρόντες από 139, <b>2</b> απόντες, <b>96</b> ελεύθεροι',
        'Περισσότερες κενές θέσεις: Πέμ 31/12 (<b>6</b>)',
        'Περισσότεροι σε άδεια: Κυρ 27/12 (<b>43</b>)',
      ],
    },
    rooms: {
      name: 'Οι θάλαμοι σήμερα και τον Δεκέμβριο', short: 'Θάλαμοι', rowHead: 'Θάλαμος', rowsWord: 'Ομάδες: Θάλαμος', count: '8 θάλαμοι',
      cols: '10 από 31', period: 'Δεκέμβριος 2026', rows: rooms.concat(total),
      sections: [
        { t: 'Δύναμη · 22/12', of: '6 από 6', cols: [['n', 'Στρατιώτες'], ['p', 'Παρόντες'], ['k', 'Κωλυόμενοι'], ['a', 'Απόντες'], ['s', 'Σε υπηρεσία'], ['free', 'Ελεύθεροι']] },
        { t: 'Υπηρεσίες · Δεκέμβριος', of: '3 από 8', cols: [['du', 'Υπηρεσίες'], ['per', 'Ανά άτομο'], ['wk', 'ΣΚ και αργίες']] },
        { t: 'Απουσίες · Δεκέμβριος', of: '1 από 5', cols: [['ab', 'Μέρες απουσίας']] },
      ],
      say: [
        'Ο Θ3 έχει <b>3,4</b> υπηρεσίες ανά άτομο· οι άλλοι θάλαμοι από 2,6 ως 2,9',
        '<b>6</b> από 8 θαλάμους δεν έχουν απόντα σήμερα',
        'Περισσότερες μέρες απουσίας: Θ4 (<b>44</b>). Λιγότερες: Θ3 (<b>29</b>)',
      ],
    },
  };

  // What every number means: the sentence of the plan (08-plan.md, section 3).
  const MEAN = {
    n: 'Οι στρατιώτες που ανήκουν στον θάλαμο εκείνη τη μέρα',
    p: 'Όσοι είναι στο στρατόπεδο και δεν είναι κωλυόμενοι',
    k: 'Όσοι έχουν δήλωση κωλυόμενου, και όσοι είναι σε ΣΤΕΠ',
    a: 'Όσοι λείπουν: άδεια, νοσοκομείο, έξοδος ή ΔΝ',
    s: 'Οι στρατιώτες που έχουν θέση υπηρεσίας τη μέρα',
    free: 'Οι παρόντες που δεν έχουν υπηρεσία τη μέρα',
    e: 'Οι θέσεις που δεν έχουν άνθρωπο',
    l: 'Όσοι είναι σε άδεια τη μέρα',
    f: 'Πόσοι αρχίζουν άδεια ή άλλη απουσία εκείνη τη μέρα',
    g: 'Πόσοι τελειώνουν απουσία εκείνη τη μέρα',
    du: 'Πόσες υπηρεσίες έκαναν στο διάστημα',
    per: 'Οι υπηρεσίες του θαλάμου διά τους στρατιώτες του που κάνουν υπηρεσίες',
    wk: 'Πόσες από αυτές ήταν Σάββατο, Κυριακή ή αργία',
    ab: 'Πόσες μέρες του διαστήματος έλειπαν. Κάθε μέρα μετρά μία φορά',
  };

  const cell = (v, extra) => `<td class="${(v === 0 ? 'z ' : '') + (extra || '')}">${num(v)}</td>`;

  /** The table with things as rows. opts.menu = headings with a menu mark, opts.plus = a last heading «+ Στήλη». */
  function table(key, opts) {
    const o = opts || {};
    const v = VIEWS[key];
    const sec = v.sections.map((s) => `<th colspan="${s.cols.length}">${s.t}</th>`).join('');
    const hd = v.sections.map((s) => s.cols.map((c, i) => `<th class="${i ? '' : 'l'}${o.menu ? ' caret' : ''}">${c[1]}</th>`).join('')).join('');
    const body = v.rows.map((r) => {
      const cls = [r.we && 'we', r.fut && 'fut', r.now && 'now', r.sum && 'sum'].filter(Boolean).join(' ');
      const tds = v.sections.map((s) => s.cols.map((c, i) => cell(r[c[0]], i ? '' : 'l')).join('')).join('');
      const n = v.sections.reduce((x, s) => x + s.cols.length, 0) + 1 + (o.plus ? 1 : 0);
      const cut = r.id === TODAY + 1 && key === 'month' ? `<tr class="cut"><td colspan="${n}">Από αύριο: όσα είναι ήδη γραμμένα</td></tr>` : '';
      return `${cut}<tr class="${cls}" data-id="${r.id}"><td class="c0">${r.name}</td>${tds}${o.plus ? '<td></td>' : ''}</tr>`;
    }).join('');
    const plus = o.plus ? '<th class="l" style="text-align:left;color:var(--info)">+ Στήλη</th>' : '';
    return `<table class="tb"><thead><tr class="sec"><th class="c0"></th>${sec}${o.plus ? '<th></th>' : ''}</tr>` +
      `<tr class="hd"><th class="c0">${v.rowHead}</th>${hd}${plus}</tr></thead><tbody>${body}</tbody></table>`;
  }

  /** One section of a view, turned: the numbers are rows (with their sentence), the things are columns. */
  function turned(key, si, ids) {
    const v = VIEWS[key];
    const rows = v.rows.filter((r) => !ids || ids.includes(r.id));
    const head = rows.map((r) => `<th class="${r.sum ? 'l' : ''}">${r.sum ? 'Σύνολο' : (r.plain || r.name)}</th>`).join('');
    const body = v.sections[si].cols.map((c) =>
      `<tr><td class="c0"><b>${c[1]}</b><span class="why">${MEAN[c[0]]}</span></td>${rows.map((r) => cell(r[c[0]], r.sum ? 'l tot' : (r.now ? 'nowc' : ''))).join('')}</tr>`).join('');
    return `<table class="tb tb--turn"><thead><tr class="hd"><th class="c0"></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  /** The list of all possible columns of a view, with tick boxes, by section. */
  function colsList(key) {
    const all = {
      month: [
        ['Δύναμη', '3 από 6', [['Δύναμη', 0], ['Παρόντες', 1], ['Κωλυόμενοι', 0], ['Απόντες', 1], ['Σε υπηρεσία', 0], ['Ελεύθεροι', 1]]],
        ['Υπηρεσίες', '2 από 8', [['Σε υπηρεσία', 1], ['Κενές θέσεις', 1], ['Υπηρεσίες', 0], ['ΣΚ και αργίες', 0]]],
        ['Άδειες', '3 από 5', [['Σε άδεια', 1], ['Φεύγουν', 1], ['Γυρίζουν', 1], ['Απολύονται', 0], ['Αιτήσεις που περιμένουν', 0]]],
      ],
      rooms: [
        ['Δύναμη', '6 από 6', [['Στρατιώτες', 1], ['Παρόντες', 1], ['Κωλυόμενοι', 1], ['Απόντες', 1], ['Σε υπηρεσία', 1], ['Ελεύθεροι', 1]]],
        ['Υπηρεσίες', '3 από 8', [['Υπηρεσίες', 1], ['Ανά άτομο', 1], ['ΣΚ και αργίες', 1], ['Διαφορά από τον μέσο όρο', 0], ['Κενές θέσεις', 0]]],
        ['Άδειες και απουσίες', '1 από 5', [['Μέρες απουσίας', 1], ['Μέρες άδειας', 0], ['Μέρες ιατρικού', 0], ['Ποινές', 0]]],
      ],
    }[key];
    return '<div class="cols">' + all.map((s) => `<h5>${s[0]}<span>${s[1]}</span></h5>` + s[2].map((c) =>
      `<label><input type="checkbox" ${c[1] ? 'checked' : ''}>${c[0]}<button class="q" aria-label="Τι σημαίνει">;</button></label>`).join('')).join('') +
      '<h5>ΗΚΑΙ<span>0 από 4</span></h5><h5>Στελέχη<span>0 από 4</span></h5><h5>Δικές μου στήλες<span>0</span></h5></div>';
  }

  /** The top bar and the side menu of the app as they are today (menu group «Καταστάσεις» folded, as at 768 px height). */
  function shell() {
    const item = (t, on) => `<a class="${on ? 'on' : ''}"><i></i>${t}</a>`;
    const grp = (t, items) => `<h6>${t}</h6>` + items.map((x) => item(x, x === 'Αναλύσεις')).join('');
    document.body.insertAdjacentHTML('afterbegin',
      '<div class="top"><span class="top__logo"></span><b>4η Ίλη</b><span class="top__find">Αναζήτηση ή εντολή… Ctrl+K</span>' +
      '<span class="top__sp"></span><span class="top__pill">Αναίρεση</span><span class="top__clock"><b>09:41</b><br>Τρί 22/12/2026</span></div>' +
      '<nav class="side">' + grp('ΗΜΕΡΑ', ['Σήμερα', 'Υπηρεσίες', 'Εξοδούχοι', 'Δύναμη', 'ΗΚΑΙ']) + grp('ΑΝΘΡΩΠΟΙ', ['Στρατιώτες', 'Στελέχη']) +
      '<h6>ΚΑΤΑΣΤΑΣΕΙΣ ▸<span>(9)</span></h6>' + grp('ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ', ['Έντυπα', 'Αναλύσεις', 'Ημερήσια Διαταγή', 'Οπλισμός', 'Οχήματα']) +
      item('Σημειώσεις') + '</nav>');
  }

  /** After the table is in the page: bring today into view. */
  function showToday() {
    const tr = document.querySelector('.tb tr.now');
    const box = tr && tr.closest('.tw');
    if (box) box.scrollTop = tr.offsetTop - box.clientHeight / 2 + 40;
  }

  const q = new URLSearchParams(location.search);
  window.kit = { VIEWS, MEAN, table, turned, colsList, shell, showToday, view: q.get('v') === 'rooms' ? 'rooms' : 'month', asked: q.get('v'), state: q.get('s') || '' };
})();
