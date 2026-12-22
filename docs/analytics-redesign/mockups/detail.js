// Detailed mockups of layout 1 of the «Αναλύσεις» redesign (Phase 5, step 2). Not app code.
// All people and numbers are FAKE sample data in the shapes of the app. Needs kit.js first.
// The page reads ?v=month|people|rooms (the view) and ?s=<state> (which panel or state is open).
(function () {
  const q = new URLSearchParams(location.search);
  const S = q.get('s') || '';
  const V = ['month', 'people', 'rooms'].includes(q.get('v')) ? q.get('v') : 'month';
  const fmt = (v, d) => (v == null ? '—' : typeof v === 'number' ? (d == null ? String(v) : v.toFixed(d)).replace('.', ',') : v);
  const signed = (v) => (v > 0.04 ? '+' : v < -0.04 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const el = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- sample soldiers (invented names)
  const SUR = ['ΑΛΕΞΙΟΥ', 'ΒΑΣΙΛΕΙΟΥ', 'ΓΕΩΡΓΙΟΥ', 'ΔΗΜΟΥ', 'ΕΥΘΥΜΙΟΥ', 'ΖΑΧΟΣ', 'ΗΛΙΟΥ', 'ΘΕΟΔΩΡΟΥ', 'ΙΩΑΝΝΟΥ', 'ΚΑΡΡΑΣ', 'ΛΑΜΠΡΟΥ', 'ΜΑΝΟΣ',
    'ΝΙΚΟΛΑΟΥ', 'ΞΕΝΟΣ', 'ΟΙΚΟΝΟΜΟΥ', 'ΠΑΠΠΑΣ', 'ΡΗΓΑΣ', 'ΣΑΒΒΑΣ', 'ΤΣΙΡΟΣ', 'ΦΩΤΙΟΥ', 'ΧΡΗΣΤΟΥ', 'ΨΑΛΤΗΣ', 'ΑΝΤΩΝΙΟΥ', 'ΒΛΑΧΟΣ', 'ΓΚΙΚΑΣ',
    'ΔΟΥΚΑΣ', 'ΚΟΝΤΟΣ', 'ΛΙΑΠΗΣ', 'ΜΠΑΚΑΣ', 'ΝΤΟΚΟΣ', 'ΠΕΤΡΟΥ', 'ΡΟΥΣΣΟΣ', 'ΣΙΜΟΣ', 'ΤΑΣΟΥΛΑΣ', 'ΦΛΩΡΟΣ', 'ΧΑΤΖΗΣ', 'ΜΕΛΑΣ', 'ΚΥΡΙΑΚΟΥ', 'ΣΤΑΘΗΣ', 'ΒΕΛΛΗΣ'];
  const FIRST = ['Γιώργος', 'Νίκος', 'Κώστας', 'Γιάννης', 'Δημήτρης', 'Παναγιώτης', 'Βασίλης', 'Θανάσης', 'Μιχάλης', 'Αντώνης', 'Στέλιος', 'Χρήστος'];
  const MEN = [18, 17, 18, 17, 18, 17, 17, 17];
  const DUT = [52, 46, 61, 44, 50, 46, 49, 44];
  const WKS = [10, 9, 13, 8, 10, 9, 10, 8];
  const spread = (total, n, salt, shake) => {
    const base = Math.floor(total / n);
    const a = Array(n).fill(base);
    for (let i = 0; i < total - base * n; i++) a[(i * 5 + salt) % n]++;
    if (shake) for (let j = 0; j < Math.floor(n / 4); j++) { a[j * 2]++; a[n - 1 - j * 2]--; }
    return a;
  };
  const people = [];
  MEN.forEach((n, r) => {
    const du = spread(DUT[r], n, r, true);
    const wk = spread(WKS[r], n, r + 2, false);
    for (let i = 0; i < n; i++) {
      const k = people.length;
      people.push({
        id: k, room: 'Θ' + (r + 1), name: `${SUR[(k * 7 + 3) % SUR.length]} ${FIRST[(k * 5 + r) % FIRST.length]}`,
        rank: k % 17 === 3 ? 'ΔΝΕΑΣ' : k % 11 === 5 ? 'ΥΔΝΕΑΣ' : 'ΣΤΡ', esso: r < 3 ? '2026 Γ΄' : r < 6 ? '2026 Δ΄' : '2026 Ε΄',
        du: du[i], wk: Math.min(wk[i], du[i]), last: (k * 7) % 13, can: 22 + ((k * 3) % 10),
      });
    }
  });
  const ALL_DU = sum(people.map((p) => p.du));
  const ALL_WK = sum(people.map((p) => p.wk));
  const MEANV = Math.round((ALL_DU / people.length) * 10) / 10;
  const pct = (a, b) => (b ? (a / b) * 100 : null);
  const load = (p) => (p.can ? ((p.wk * 2 + (p.du - p.wk)) / p.can) * 30 : null);

  // ---------------------------------------------------------------- the list of data (every possible column)
  const SVC = ['Θαλαμοφύλακας', 'Σκοπός', 'Περίπολος', 'Πυλωρός', 'Εστιατόρια', 'Λ/Υ – Δ/Υ'];
  const LEAVES = ['Κανονική', 'Ειδική', 'ΑΜΔ', 'ΥΕΘΑ', 'Τιμητική', 'Αναρρωτική'];
  const MED = ['ΕΥ', 'ΕΑ', 'ΕΑΡΒ', 'ΕΟ', 'ΣΤΕΠ', 'Νοσοκομείο'];
  const off = (list) => list.map((x) => [x, 0]);
  const CAT = {
    // The numbers of a day: the whole list of Έντυπα › «Πίνακας με αριθμούς» (src/core/reports/metrics.ts, metricsWeapons.ts),
    // with the same group names, plus the few new ones of the plan (Ελεύθεροι, Φεύγουν, Γυρίζουν, Απολύονται, Οχήματα).
    month: [
      { t: 'Δύναμη', items: [['Σε δύναμη (στρατιώτες)', 0], ['Παρόντες', 1], ['Κωλυόμενοι', 0], ['Απόντες', 1], ['Ελεύθεροι', 1], ['Μέσα στο στρατόπεδο', 0],
        ['Ένοπλοι (Σ.Ι.)', 0], ['Άοπλοι (Σ.Ι.)', 0], ['Αποσπασμένοι σε εμάς', 0], ['Σε δύναμη: στρατιώτες και στελέχη', 0], ['Ήρθαν στη δύναμη', 0], ['Έφυγαν από τη δύναμη', 0]],
        fam: ['Μία στήλη για κάθε Σ.Ι.', off(['Σ.Ι. Ι1', 'Σ.Ι. Ι2', 'Σ.Ι. Ι3', 'Σ.Ι. Ι4'])] },
      { t: 'Υπηρεσίες της μέρας', items: [['Σε υπηρεσία', 1], ['Σε ένοπλη υπηρεσία', 0], ['Θέσεις υπηρεσιών', 0], ['Θέσεις γεμάτες', 0], ['Κενές θέσεις', 1],
        ['Ένοπλες θέσεις', 0], ['Ένοπλες θέσεις γεμάτες', 0], ['Ένοπλες θέσεις κενές', 0]],
        fam: ['Για κάθε υπηρεσία: άτομα και κενές θέσεις', off(SVC.concat(SVC.map((x) => x + ' (κενές θέσεις)')))] },
      { t: 'Άδειες', items: [['Σε άδεια', 1], ['Φεύγουν', 1], ['Γυρίζουν', 1], ['Απολύονται', 0], ['Κανονική άδεια', 0], ['Τιμητική άδεια', 0], ['Αναρρωτική άδεια', 0]],
        fam: ['Μία στήλη για κάθε είδος άδειας', off(['Ειδική', 'ΑΜΔ', 'ΥΕΘΑ'])] },
      { t: 'Καταστάσεις', items: [['Σε απόσπαση', 1], ['Τιμωρημένοι', 0], ['Εισαγωγή ΣΤΕΠ', 0], ['Εισαγωγή σε νοσοκομείο', 0], ['Σε άγνοια', 0], ['Σε λιποταξία', 0], ['Αδικαιολόγητη απουσία', 0]],
        fam: ['Μία στήλη για κάθε λόγο κίνησης', off(['ΣΧΟΛΕΙΟ', 'ΑΣΚΗΣΗ', 'ΔΙΑΘΕΣΗ'])] },
      { t: 'Ιατρικά', items: [['Όλα τα ιατρικά', 0], ['Ελεύθερος Υπηρεσίας (ΕΥ)', 0], ['Ελεύθερος Ασκήσεων (ΕΑ)', 0], ['Ελεύθερος Αρβύλων (ΕΑΡΒ)', 0], ['Ελεύθερος Ορθοστασίας (ΕΟ)', 0]],
        fam: ['Μία στήλη για κάθε δικό σου ιατρικό', off(['Ιατρικό «Οδοντίατρος»', 'Ιατρικό «Εξετάσεις»'])] },
      { t: 'Αιτήσεις', items: [['Αιτούντες της μέρας', 0], ['Αιτήσεις που εκκρεμούν', 0], ['Αιτήσεις που περιμένουν (όλες οι μέρες)', 0], ['Αιτήσεις που εγκρίθηκαν', 0], ['Αιτήσεις που απορρίφθηκαν', 0]] },
      { t: 'Έξοδοι και παραμένοντες', items: [['Εξοδούχοι και ΔΝ', 0], ['Εξοδούχοι', 0], ['ΔΝ', 0], ['Παραμένοντες', 0], ['Βγαίνουν σήμερα ΔΝ', 0], ['Βγαίνουν σήμερα εξοδούχοι', 0], ['Γυρίζουν απόψε', 0], ['Γυρίζουν αύριο', 0]] },
      { t: 'Κωλυόμενοι (εξωτερική υπηρεσία)', items: [['Κωλυόμενοι με δήλωση (όλοι)', 0], ['Κωλυόμενοι που αφαιρούνται από τους παρόντες', 0], ['Κωλυόμενοι που μένουν παρόντες', 0]] },
      { t: 'Στελέχη', items: [['Στελέχη σε δύναμη', 0], ['Στελέχη κωλυόμενα', 0], ['Στελέχη απόντα', 0], ['Στελέχη σε υπηρεσία', 0]] },
      { t: 'Οπλισμός', items: [['Δύναμη όπλων', 0], ['ΕΝΤΟΣ (στον οπλοβαστό)', 0], ['ΕΚΤΟΣ (σύνολο)', 0], ['ΕΚΤΟΣ με έξοδο όπλου', 0], ['ΕΚΤΟΣ λόγω ένοπλης υπηρεσίας', 0], ['ΑΠΩΝ (όπλο εκτός στρατοπέδου)', 0],
        ['Χωρίς όπλο (ένοπλοι κατά Σ.Ι.)', 0], ['Άοπλοι με όπλο', 0], ['Χωρίς θέση στον οπλοβαστό', 0], ['Να παραδώσουν', 0], ['Έξοδοι όπλων της μέρας', 0], ['Είσοδοι όπλων της μέρας', 0]] },
      { t: 'Οχήματα', items: [['Διαθέσιμα', 0], ['Προς επισκευή', 0], ['Σε ακινησία', 0]] },
      { t: 'Σύνολα ΗΚΑΙ', items: [['ΗΚΑΙ: Δύναμη', 0], ['ΗΚΑΙ: Στρατιώτες', 0], ['ΗΚΑΙ: Στελέχη', 0], ['ΗΚΑΙ: Κωλυόμενοι', 0], ['ΗΚΑΙ: Απόντες', 0], ['ΗΚΑΙ: Διαθέσιμοι', 0]],
        fam: ['Μία στήλη για κάθε στήλη και γραμμή της ΗΚΑΙ', off(['ΗΚΑΙ κωλυόμενοι: Υπηρεσία', 'ΗΚΑΙ κωλυόμενοι: Ελεύθεροι υπηρεσίας', 'ΗΚΑΙ απόντες: Κανονική άδεια', 'ΗΚΑΙ απόντες: Νοσοκομείο', 'ΗΚΑΙ απόντες: Απόσπαση', 'ΗΚΑΙ γραμμή: Στρατιώτες', 'ΗΚΑΙ γραμμή: Δεκανείς'])] },
      { t: 'Δικές μου στήλες', own: 1, items: [['Απόντες και κωλυόμενοι', 0], ['% παρόντων', 0]] },
    ],
    people: [
      { t: 'Στοιχεία', items: [['Βαθμός', 1], ['Θάλαμος', 0], ['Ουλαμός', 0], ['ΕΣΣΟ', 1], ['Ειδικότητα', 0], ['Ο/Σ', 0], ['Σ.Ι.', 0], ['Πόστο', 0], ['Ρόλος', 0],
        ['Αριθμός όπλου', 0], ['Ήρθε στις', 0], ['Μέρα απόλυσης', 0], ['Μέρες ως την απόλυση', 0], ['Μήνες θητείας', 0], ['Αποσπασμένος σε εμάς', 0], ['Κατάσταση σήμερα', 0], ['Επιστρέφει στις', 0]] },
      { t: 'Υπηρεσίες', items: [['Υπηρεσίες', 1], ['ΣΚ και αργίες', 1], ['Καθημερινές', 0], ['Ένοπλες', 0], ['Άοπλες', 0], ['Διαφορά από τον μέσο όρο', 1], ['Μέρες που μπορούσε', 0],
        ['Μέρες από την τελευταία', 1], ['Όριο του μήνα', 0], ['Υπηρεσίες Μονάδας', 0]], fam: ['Μία στήλη για κάθε υπηρεσία', off(SVC)] },
      { t: 'Άδειες', items: [['Μέρες απουσίας', 0], ['Μέρες άδειας', 0], ['Άδειες (φορές)', 0], ['Υπόλοιπο κανονικής', 0], ['Υπόλοιπο ΤΑΠ', 0], ['Αιτήσεις', 0]], fam: ['Μέρες για κάθε είδος άδειας', off(LEAVES)] },
      { t: 'Ιατρικά', items: [['Μέρες ιατρικού', 0], ['Ιατρικά (φορές)', 0]], fam: ['Μέρες για κάθε ιατρικό', off(MED)] },
      { t: 'Ποινές', items: [['Ποινές', 0], ['Μέρες ποινής', 0]] },
      { t: 'Κινήσεις', items: [['Μέρες σε απόσπαση', 0], ['Αποσπάσεις (φορές)', 0], ['Μέρες εκτός με λόγο κίνησης', 0]] },
      { t: 'Έξοδοι', items: [['Έξοδοι', 0], ['Διανυκτερεύσεις (ΔΝ)', 0], ['Μέρες από την τελευταία έξοδο', 0]] },
      { t: 'Οπλισμός', items: [['Κινήσεις όπλου', 0]] },
      { t: 'Κενά στοιχεία', items: [['Έχει τηλέφωνο', 0], ['Έχει IBAN', 0], ['Έχει ΑΜΚΑ', 0], ['Έχει ΑΦΜ', 0], ['Έχει e-mail', 0], ['Έχει ομάδα αίματος', 0]] },
      { t: 'Δικά μου πεδία', items: [['Δίπλωμα οδήγησης', 0], ['Κολύμβηση', 0]] },
      { t: 'Δικές μου στήλες', own: 1, items: [['% ΣΚ', 1]] },
    ],
  };
  CAT.rooms = CAT.month;
  const count = (sec) => {
    const all = sec.items.concat(sec.fam ? sec.fam[1] : []);
    return [all.filter((c) => c[1]).length, all.length];
  };
  const catCount = (v) => CAT[v].map(count).reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);

  // ---------------------------------------------------------------- the views
  const month = kit.VIEWS.month.rows;
  month.forEach((r) => { r.aps = Math.min(r.a, r.id >= 10 ? 2 : 1); });
  const rooms = kit.VIEWS.rooms.rows;
  const FILTERED = S === 'filters' && V === 'people';
  const keep = (p) => !FILTERED || ((p.room === 'Θ3' || p.room === 'Θ5') && p.du >= 4) || (p.room === 'Θ1' && p.wk >= 1);
  const shown = people.filter(keep);
  const top = shown.slice().sort((a, b) => b.du - a.du)[0];
  const high = shown.filter((p) => p.du - MEANV >= 2).length;
  const SH_DU = sum(shown.map((p) => p.du)), SH_WK = sum(shown.map((p) => p.wk));
  const VIEW = {
    month: {
      name: 'Ο μήνας μέρα με τη μέρα', rowsWord: 'Μέρες', sort: 'Μέρα', count: '31 μέρες', ready: true,
      say: kit.VIEWS.month.say,
    },
    people: {
      name: 'Υπηρεσίες ανά στρατιώτη', rowsWord: 'Στρατιώτες ανά θάλαμο', sort: 'Υπηρεσίες ↓', count: '139 στρατιώτες',
      say: [
        `Περισσότερες υπηρεσίες: <b>${top.name}</b> (${top.room}) με <b>${top.du}</b>. Μέσος όρος <b>${fmt(SH_DU / shown.length, 1)}</b>`,
        `<b>${high}</b> στρατιώτες έχουν 2 ή περισσότερες πάνω από τον μέσο όρο`,
        `Στις υπηρεσίες του μήνα, <b>${fmt(pct(SH_WK, SH_DU), 1)}%</b> ήταν Σάββατο, Κυριακή ή αργία`,
      ],
    },
    rooms: {
      name: 'Οι θάλαμοι σήμερα και τον Δεκέμβριο', rowsWord: 'Ομάδες: Θάλαμος', sort: 'Θάλαμος', count: '8 θάλαμοι', ready: true,
      say: kit.VIEWS.rooms.say,
    },
  };
  const view = VIEW[V];

  // ---------------------------------------------------------------- tables
  const td = (v, cls, d) => `<td class="${(v === 0 ? 'z ' : '') + (cls || '')}">${fmt(v, d)}</td>`;
  const head = (secs, o) => {
    const sec = secs.map((s) => `<th colspan="${s.cols.length}" class="${s.own ? 'own' : ''}">${s.t}</th>`).join('');
    const hd = secs.map((s) => s.cols.map((c, i) =>
      `<th class="${[i ? '' : 'l', c.t ? 't' : '', c.srt ? 'srt' : '', s.own ? 'own' : '', c.n === o.open ? 'open' : ''].join(' ')}" data-col="${c.n}">${c.n}</th>`).join('')).join('');
    return `<thead><tr class="sec"><th class="c0"></th>${sec}<th></th></tr><tr class="hd"><th class="c0">${o.rowHead}</th>${hd}<th class="l plus">+ Στήλη</th></tr></thead>`;
  };

  function monthTable(o) {
    const secs = [
      { t: 'Δύναμη', cols: [{ n: 'Παρόντες', k: 'p' }, { n: 'Απόντες', k: 'a' }, { n: 'Ελεύθεροι', k: 'free' }] },
      { t: 'Υπηρεσίες', cols: [{ n: 'Σε υπηρεσία', k: 's' }, { n: 'Κενές θέσεις', k: 'e' }] },
      { t: 'Άδειες', cols: [{ n: 'Σε άδεια', k: 'l' }, { n: 'Φεύγουν', k: 'f' }, { n: 'Γυρίζουν', k: 'g' }] },
      { t: 'Καταστάσεις', cols: [{ n: 'Σε απόσπαση', k: 'aps' }] },
    ];
    const cols = secs.reduce((a, s) => a.concat(s.cols.map((c, i) => ({ ...c, first: !i }))), []);
    const n = cols.length + 2;
    const body = month.map((r) => {
      const cls = [r.we && 'we', r.fut && 'fut', r.now && 'now'].filter(Boolean).join(' ');
      const cut = r.id === 23 ? `<tr class="cut"><td colspan="${n}">Από αύριο: όσα είναι ήδη γραμμένα</td></tr>` : '';
      const tds = cols.map((c) => td(r[c.k], (c.first ? 'l ' : '') + (o.hi && o.hi[0] === r.id && o.hi[1] === c.k ? 'hi' : ''))).join('');
      return `${cut}<tr class="${cls}"><td class="c0">${r.name}</td>${tds}<td class="l"></td></tr>`;
    }).join('');
    const foot = (label, f, cls, d) =>
      `<tr class="ft ${cls}"><td class="c0">${label}</td>${cols.map((c) => td(f(month.map((r) => r[c.k])), c.first ? 'l' : '', d)).join('')}<td class="l"></td></tr>`;
    return `<table class="tb ${o.dim ? 'tb--dim' : ''}">${head(secs, { rowHead: 'Μέρα', open: o.open })}<tbody>${body}` +
      foot('Μέσος όρος 31 ημερών', (a) => sum(a) / a.length, 'ft1', 1) + foot('Μεγαλύτερο', (a) => Math.max.apply(null, a), 'ft2') + '</tbody></table>';
  }

  function peopleTable(o) {
    const secs = [
      { t: 'Στοιχεία', cols: [{ n: 'Βαθμός', k: 'rank', t: 1 }, { n: 'ΕΣΣΟ', k: 'esso', t: 1 }] },
      { t: 'Υπηρεσίες · Δεκέμβριος', cols: [{ n: 'Υπηρεσίες', k: 'du', srt: 1 }, { n: 'ΣΚ και αργίες', k: 'wk' }, { n: 'Διαφορά από τον μέσο όρο', k: 'diff' }, { n: 'Μέρες από την τελευταία', k: 'last' }] },
      { t: 'Δικές μου στήλες', own: 1, cols: [{ n: '% ΣΚ', k: 'pct' }].concat(o.load ? [{ n: 'Βάρος ανά 30 μέρες', k: 'load' }] : []) },
    ];
    const wait = o.wait || [];
    const cell = (p, c, first, own) => {
      const cls = (first ? 'l ' : '') + (own ? 'own ' : '') + (c.t ? 't ' : '');
      if (wait.includes(c.k)) return `<td class="wait ${cls}"><i></i></td>`;
      if (c.k === 'diff') return p.sum ? td(null, cls) : `<td class="${cls}${p.du - MEANV >= 2 ? 'pos' : ''}">${signed(p.du - MEANV)}</td>`;
      if (c.k === 'pct') return td(pct(p.wk, p.du), cls, 1).replace('</td>', p.du ? '%</td>' : '</td>');
      if (c.k === 'load') return td(p.sum ? ((p.wk * 2 + (p.du - p.wk)) / p.can) * 30 : load(p), cls, 1);
      if (c.k === 'last') return td(p.sum || !p.du ? null : p.last, cls);
      if (c.t) return `<td class="${cls}">${p.sum ? '' : p[c.k]}</td>`;
      return td(p[c.k], cls);
    };
    const row = (p, cls, name) => `<tr class="${cls}"><td class="c0">${name}</td>${secs.map((s) => s.cols.map((c, i) => cell(p, c, !i, s.own)).join('')).join('')}<td class="l"></td></tr>`;
    const tot = (list) => ({ sum: 1, du: sum(list.map((p) => p.du)), wk: sum(list.map((p) => p.wk)), can: sum(list.map((p) => p.can)) });
    const body = MEN.map((n, r) => {
      const list = shown.filter((p) => p.room === 'Θ' + (r + 1)).sort((a, b) => b.du - a.du || a.name.localeCompare(b.name, 'el'));
      if (!list.length) return '';
      return row(tot(list), 'grp', `Θ${r + 1}<span>${FILTERED ? list.length + ' από ' + n : n + ' στρατιώτες'}</span>`) + list.map((p) => row(p, '', p.name)).join('');
    }).join('');
    const empty = `<tr><td colspan="${secs.reduce((a, s) => a + s.cols.length, 2)}" style="height:300px;border:0"></td></tr>`;
    return `<table class="tb">${head(secs, { rowHead: 'Στρατιώτης', open: o.open })}<tbody>${o.none ? empty : body + row(tot(shown), 'ft ft2', `Σύνολο ${shown.length} στρατιωτών`)}</tbody></table>`;
  }

  function roomsTable(o) {
    if (o.turn) {
      return kit.VIEWS.rooms.sections.map((s, i) => `<div class="turnsec">${s.t}</div>` + kit.turned('rooms', i)).join('');
    }
    const secs = kit.VIEWS.rooms.sections.map((s) => ({ t: s.t, cols: s.cols.map((c) => ({ n: c[1], k: c[0] })) }));
    const body = rooms.map((r) => `<tr class="${r.sum ? 'ft ft2' : ''}"><td class="c0">${r.name}</td>${secs.map((s) => s.cols.map((c, i) => td(r[c.k], i ? '' : 'l')).join('')).join('')}<td class="l"></td></tr>`).join('');
    return `<table class="tb">${head(secs, { rowHead: 'Θάλαμος' })}<tbody>${body}</tbody></table>`;
  }

  // ---------------------------------------------------------------- the set-up panel
  const TABS = ['Γραμμές', 'Στήλες', 'Φίλτρα', 'Ταξινόμηση', 'Περίοδος'];
  const TAB_OF = { rows: 0, cols: 1, find: 1, filters: 2, sort: 3, period: 4 };
  const tick = (name, on, extra) => `<label class="tick"><input type="checkbox" ${on ? 'checked' : ''}><span>${name}</span>${extra || ''}</label>`;
  const moveQ = (on) => (on ? '<span class="mv"><button aria-label="Πιο πάνω">▲</button><button aria-label="Πιο κάτω">▼</button></span>' : '') + '<button class="q" aria-label="Τι σημαίνει">?</button>';

  const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function colsTab() {
    const [on, all] = catCount(V);
    const find = S === 'find' ? 'αποσπ' : '';
    const hit = (i) => plain(i[0]).includes(plain(find));
    const mark = (n) => (find ? n.replace(new RegExp('(' + find + ')', 'i'), '<b>$1</b>') : n);
    const open = V === 'people' ? ['Υπηρεσίες', 'Δικές μου στήλες'] : ['Δύναμη', 'Υπηρεσίες της μέρας'];
    const line = (i) => tick(mark(i[0]), i[1], moveQ(i[1]));
    const secs = CAT[V].map((s) => {
      const c = count(s);
      const items = find ? s.items.filter(hit) : s.items;
      const fam = s.fam ? (find ? s.fam[1].filter(hit) : s.fam[1]) : [];
      if (find && !items.length && !fam.length) return '';
      const isOpen = find || open.includes(s.t);
      const famHtml = fam.length ? `<div class="fam">${s.fam[0]}<a>Όλες</a></div><div class="sub">${fam.map(line).join('')}</div>` : '';
      const n = find ? `${items.length + fam.length} από ${c[1]}` : `${c[0]} από ${c[1]}`;
      return `<h5 class="${isOpen ? 'open' : ''}">${s.t}<span>${n}</span></h5>` + (isOpen ? `<div class="sec">${items.map(line).join('')}${famHtml}</div>` : '');
    }).join('');
    return (find ? `<div class="inp inp--on">${find}</div>` : '<div class="field">Βρες στήλη…</div>') +
      `<div class="three" style="margin-top:8px"><span class="on">Όλες ${all}</span><span>Φαίνονται ${on}</span><span>Δικές μου</span></div>` +
      `<div class="cat">${secs}</div>`;
  }
  const rowsTab = () => {
    const person = V === 'people';
    return '<span class="lbl">Ποιους αφορά</span><div class="sel">Στρατιώτες</div>' +
      '<span class="lbl">Μια γραμμή είναι</span>' +
      `<div class="three"><span class="${person ? 'on' : ''}">Στρατιώτης</span><span class="${V === 'rooms' ? 'on' : ''}">Ομάδα</span><span class="${V === 'month' ? 'on' : ''}">Μέρα</span></div>` +
      (person ? '<span class="lbl">Κάτω από γραμμές ομάδας</span><div class="sel">Θάλαμος</div>'
        : V === 'rooms' ? '<span class="lbl">Ομάδες κατά</span><div class="sel">Θάλαμος</div><span class="lbl">Και μέσα σε κάθε ομάδα</span><div class="sel">Τίποτα</div>'
          : '<span class="lbl">Κάθε γραμμή</span><div class="three"><span class="on">Μέρα</span><span>Εβδομάδα</span><span>Μήνας</span></div>') +
      '<span class="lbl">Στο τέλος του πίνακα</span>' +
      (V === 'month'
        ? '<label class="tick tick--off"><input type="checkbox" disabled>Σύνολο<span class="r">Οι αριθμοί μιας μέρας δεν αθροίζονται</span></label>' + tick('Μέσος όρος', 1) + tick('Μικρότερο', 0) + tick('Μεγαλύτερο', 1)
        : tick('Σύνολο', 1) + tick('Μέσος όρος', 0) + tick('Μικρότερο', 0) + tick('Μεγαλύτερο', 0)) +
      (person ? tick('Σύνολο σε κάθε ομάδα', 1) : '') +
      '<span class="lbl">Γραμμές που έκρυψες με το χέρι</span>' +
      `<div class="tick">${person ? '2 στρατιώτες' : 'Καμία'}${person ? '<span class="r"><a style="color:var(--info)">Δείξε τους</a></span>' : ''}</div>`;
  };
  const cond = (a, b, c) => `<div class="cond"><span class="sel"><span>${a}</span></span><span class="sel"><span>${b}</span></span><span class="sel"><span>${c}</span></span><button class="x" aria-label="Βγάλε τον όρο">×</button></div>`;
  const filtersTab = () => '<span class="lbl">Μένουν όσοι</span>' + cond('Θάλαμος', 'είναι', 'Θ3, Θ5') + cond('Υπηρεσίες', 'τουλάχιστον', '4') +
    '<button class="btn">+ Όρος</button><div class="or" style="margin-top:16px">ή</div>' + cond('Θάλαμος', 'είναι', 'Θ1') + cond('ΣΚ και αργίες', 'τουλάχιστον', '1') +
    '<div class="rowx"><button class="btn">+ Όρος</button><button class="btn">+ Ομάδα όρων (ή)</button></div>' +
    `<p class="note" style="margin-top:16px"><b>${shown.length}</b> από 139 στρατιώτες</p>`;
  const sortTab = () => '<span class="lbl">Πρώτα κατά</span><div class="two"><span class="sel">Υπηρεσίες</span><span class="sel">Από τις περισσότερες</span></div>' +
    '<span class="lbl">Μετά κατά</span><div class="two"><span class="sel">Επώνυμο</span><span class="sel">Α → Ω</span></div>' +
    '<div style="margin-top:12px"><button class="btn">+ Ακόμα ένα</button></div>' + tick('Οι ομάδες με τη σειρά των θαλάμων', 1);
  const periodTab = () => '<div class="pchips"><span class="chip">Σήμερα</span><span class="chip">Αυτή η εβδομάδα</span><span class="chip on">Αυτός ο μήνας</span><span class="chip">Προηγούμενος μήνας</span>' +
    '<span class="chip">3 μήνες</span><span class="chip">Όλη η σειρά ΕΣΣΟ</span><span class="chip">Επόμενες 14 μέρες</span></div>' +
    '<span class="lbl">Ή από – έως</span><div class="two"><span class="inp">01/12/2026</span><span class="inp">31/12/2026</span></div>' +
    '<span class="lbl">Οι αριθμοί μιας μέρας δείχνουν</span><div class="sel">Σήμερα, Τρί 22/12</div>';

  function ownPanel(complex) {
    const name = complex ? 'Βάρος ανά 30 μέρες' : '% ΣΚ';
    const kinds = ['Άθροισμα', 'Διαφορά', 'Διαίρεση', 'Ποσοστό', 'Μέσος όρος', 'Δικός τύπος'];
    const on = complex ? 5 : 3;
    const three = people.filter((p) => p.room === 'Θ1').sort((a, b) => b.du - a.du).slice(0, 3);
    const short = (p) => p.name.replace(/ (.).*/, ' $1.');
    const body = complex
      ? '<div class="fx"><span class="o">(</span><span class="c">ΣΚ και αργίες</span><span class="o">×</span><span class="n">2</span><span class="o">+</span><span class="c">Καθημερινές</span><span class="o">)</span>' +
        '<span class="o">÷</span><span class="c">Μέρες που μπορούσε</span><span class="o">×</span><span class="n">30</span><span class="cur"></span></div>' +
        '<div class="keys"><button>+</button><button>−</button><button>×</button><button>÷</button><button>(</button><button>)</button><button class="w">Αριθμός</button><button class="w">⌫</button></div>' +
        '<div class="keys"><button class="w">+ Στήλη…</button><button class="w">Αν … τότε</button><button class="w">% του συνόλου</button><button class="w">Μέσος όρος όλων</button><button class="w">Τρέχον άθροισμα</button><button class="w">Θέση στη σειρά</button></div>'
      : '<div class="sel">ΣΚ και αργίες</div><div class="of">ως ποσοστό του</div><div class="sel">Υπηρεσίες</div>';
    const trial = three.map((p) => complex
      ? `<tr><td>${short(p)}</td><td>(${p.wk} × 2 + ${p.du - p.wk}) ÷ ${p.can} × 30</td><td>${fmt(load(p), 1)}</td></tr>`
      : `<tr><td>${short(p)}</td><td>${p.wk} ÷ ${p.du}</td><td>${fmt(pct(p.wk, p.du), 1)}%</td></tr>`).join('');
    const can = sum(people.map((p) => p.can));
    const total = complex
      ? `<tr><td>Σύνολο</td><td>(${ALL_WK} × 2 + ${ALL_DU - ALL_WK}) ÷ ${can} × 30</td><td>${fmt(((ALL_WK * 2 + ALL_DU - ALL_WK) / can) * 30, 1)}</td></tr>`
      : `<tr><td>Σύνολο</td><td>${ALL_WK} ÷ ${ALL_DU}</td><td>${fmt(pct(ALL_WK, ALL_DU), 1)}%</td></tr>`;
    return {
      title: 'Δική μου στήλη', back: 'Στήλες',
      body: `<span class="lbl">Όνομα</span><div class="inp">${name}</div>` +
        `<span class="lbl">Τι υπολογίζει</span><div class="kinds">${kinds.map((k, i) => `<span class="${i === on ? 'on' : ''}">${k}</span>`).join('')}</div>` +
        `<div style="margin-top:12px">${body}</div>` +
        `<span class="lbl">Δείξε ως</span><div class="two"><span class="sel">${complex ? 'Αριθμός' : 'Ποσοστό %'}</span><span class="sel">1 δεκαδικό</span></div>` +
        '<span class="lbl">Στη γραμμή «Σύνολο»</span><div class="radio on"><i></i>Ο ίδιος υπολογισμός πάνω στα σύνολα</div><div class="radio"><i></i>Άθροισμα των γραμμών</div><div class="radio"><i></i>Κενό</div>' +
        `<span class="lbl">Δοκιμή με τις πρώτες γραμμές</span><table class="trial">${trial}${total}</table>` +
        `<span class="lbl">Τι σημαίνει, με δικά σου λόγια</span><div class="inp" style="height:auto;padding:6px 12px;line-height:1.35">${complex ? 'Οι υπηρεσίες ΣΚ μετρούν διπλά. Ανά 30 μέρες που μπορούσε' : 'Πόσες από τις υπηρεσίες του ήταν ΣΚ ή αργία'}</div>`,
      foot: '<button class="btn btn--main">Αποθήκευση στήλης</button><button class="btn">Άκυρο</button>',
    };
  }

  const meanPanel = () => ({
    title: 'Ελεύθεροι', close: 1,
    body: '<dl class="mean" style="margin:0">' +
      '<dd class="big">Οι παρόντες που δεν έχουν υπηρεσία τη μέρα</dd>' +
      '<dt>Πώς μετριέται</dt><dd>Παρόντες μείον όσοι παρόντες έχουν θέση υπηρεσίας<div class="eq">Τρί 22/12: 137 − 41 = <b>96</b></div></dd>' +
      '<dt>Ποια ώρα</dt><dd>Σήμερα μετρά τώρα (09:41). Κάθε άλλη μέρα στις 08:00, όπως η ΗΚΑΙ</dd>' +
      '<dt>Δεν μετρά</dt><dd>Τα στελέχη. Τους κωλυόμενους, γιατί δεν είναι στους παρόντες</dd>' +
      '<dt>Σε περίοδο</dt><dd>Είναι αριθμός μιας μέρας. Δεν αθροίζεται σε μέρες· στο τέλος του πίνακα δείχνει μέσο όρο</dd>' +
      '<dt>Ο ίδιος αριθμός αλλού</dt><dd>Σε καμία άλλη σελίδα. Οι «Παρόντες» είναι ίδιοι με τη <a>Δύναμη</a></dd></dl>',
    foot: '<button class="btn">Ποιοι είναι οι 96</button><button class="btn">Νέα στήλη από αυτή…</button>',
  });

  function whoPanel() {
    const kinds = Array(29).fill('Κανονική').concat(Array(3).fill('Ειδική'), Array(2).fill('Τιμητική'));
    const until = ['28/12', '02/01', '07/01', '30/12', '02/01', '04/01'];
    const rows = kinds.map((k, i) => {
      const p = people[(i * 4 + 1) % people.length];
      return { p, k, to: until[i % until.length] };
    }).sort((a, b) => a.p.room.localeCompare(b.p.room) || a.p.name.localeCompare(b.p.name, 'el'));
    return {
      title: 'Τετ 23/12 · Φεύγουν · 34', close: 1, cls: 'who',
      body: '<div class="who__sum"><span class="chip">Κανονική <i>29</i></span><span class="chip">Ειδική <i>3</i></span><span class="chip">Τιμητική <i>2</i></span></div>' +
        '<table><thead><tr><th>Στρατιώτης</th><th>Θάλ.</th><th>Άδεια</th><th>Έως</th></tr></thead><tbody>' +
        rows.map((r) => `<tr><td><a>${r.p.name}</a></td><td>${r.p.room}</td><td>${r.k}</td><td>${r.to}</td></tr>`).join('') + '</tbody></table><p class="note" style="margin-top:12px">34 άδειες, όσες γράφει το κελί</p>',
      foot: '<button class="btn">Άνοιξε ως πίνακα</button>',
    };
  }

  function panel() {
    let p;
    if (S in TAB_OF) {
      const i = TAB_OF[S];
      p = { tabs: i, body: [rowsTab, colsTab, filtersTab, sortTab, periodTab][i](), foot: i === 1 ? '<button class="btn btn--main">+ Δική μου στήλη</button><span class="sp"></span><button class="btn">Κλείσε</button>' : '<span class="sp"></span><button class="btn">Κλείσε</button>' };
    } else if (S === 'own' || S === 'own2') p = ownPanel(S === 'own2');
    else if (S === 'mean') p = meanPanel();
    else if (S === 'who') p = whoPanel();
    else return '';
    const top = p.tabs != null
      ? `<div class="panel__top"><h3>Ρύθμιση του πίνακα</h3></div><div class="ptabs">${TABS.map((t, i) => `<span class="${i === p.tabs ? 'on' : ''}">${t}</span>`).join('')}</div>`
      : `<div class="panel__top">${p.back ? `<button class="btn btn--quiet">‹ ${p.back}</button>` : ''}<h3>${p.title}</h3><span class="sp"></span>${p.close ? '<button class="btn btn--quiet">Κλείσε</button>' : ''}</div>`;
    return `<aside class="panel ${p.cls || ''}">${top}<div class="panel__body">${p.body}</div><div class="panel__foot">${p.foot}</div></aside>`;
  }

  // ---------------------------------------------------------------- pop-ups and the dialog
  const viewsPop = () => {
    const it = (n, r, cls, extra) => `<div class="it ${cls || ''}">${n}${extra || `<span class="r">${r}</span>`}</div>`;
    return '<div class="pop" style="left:0;top:40px;width:520px"><div class="field">Βρες προβολή…</div>' +
      '<h6>Οι δικές μου</h6>' +
      it('Υπηρεσίες ανά στρατιώτη', 'Στρατιώτες · 7 στήλες') +
      it('Άδειες Χριστουγέννων', '', 'hov', '<span class="acts"><a>Αντίγραφο</a><a>Μετονομασία</a><a>Άνοιγε πρώτη</a><a class="red">Διαγραφή</a></span>') +
      it('Ποιοι δεν βγήκαν ΣΚ', 'Στρατιώτες · 5 στήλες') +
      '<h6>Έτοιμες</h6>' +
      it('Ο μήνας μέρα με τη μέρα <span class="star">ανοίγει πρώτη</span>', 'Μέρες · 9 στήλες', V === 'month' ? 'on' : '') +
      it('Σήμερα ανά θάλαμο', 'Θάλαμοι · 6 στήλες') + it('Υπηρεσίες του μήνα ανά θάλαμο', 'Θάλαμοι · 4 στήλες') +
      it('Απουσίες του μήνα ανά στρατιώτη', 'Στρατιώτες · 6 στήλες') + it('Οι επόμενες 14 μέρες', 'Μέρες · 5 στήλες') + it('Κενά στοιχεία', 'Όλο το γραφείο · 5 στήλες') +
      '<div class="foot"><button class="btn btn--main">+ Νέα προβολή</button></div></div>';
  };
  const headPop = () => {
    const it = (n, r) => `<div class="it">${n}${r ? `<span class="r">${r}</span>` : ''}</div>`;
    return '<div class="pop" id="hpop" style="width:272px">' + it('Από το μεγαλύτερο') + it('Από το μικρότερο') + it('Φίλτρο σε αυτή τη στήλη…') + '<hr>' +
      it('Πιο αριστερά') + it('Πιο δεξιά') + it('Κρύψε τη στήλη') + '<hr>' +
      it('Μπάρα στα κελιά') + it('Στο τέλος του πίνακα', 'Μέσος όρος') + it('Νέα στήλη από αυτή…') + '<hr>' + it('Τι σημαίνει') + '</div>';
  };
  const newDlg = () => {
    const tile = (a, b, on) => `<span class="${on ? 'on' : ''}">${a}<small>${b}</small></span>`;
    return '<div class="scrim"><div class="dlg"><h2>Νέα προβολή</h2>' +
      '<span class="lbl">Τι είναι μια γραμμή του πίνακα</span><div class="tiles">' +
      tile('Στρατιώτης', '139', 1) + tile('Στέλεχος', '22') + tile('Θάλαμος', '8') + tile('Άλλη ομάδα', 'Βαθμός, ΕΣΣΟ…') +
      tile('Μέρα', 'Ημερολόγιο') + tile('Υπηρεσία', '6') + tile('Όπλο', '152') + tile('Όχημα', '9') + '</div>' +
      '<span class="lbl">Ξεκίνα με στήλες από</span><div class="sets">' +
      tick('Στοιχεία', 1) + tick('Υπηρεσίες', 1) + tick('Άδειες', 0) + tick('Ιατρικά', 0) + tick('Ποινές', 0) + tick('Έξοδοι', 0) + '</div>' +
      '<span class="lbl">Ή ξεκίνα από μια προβολή που υπάρχει</span><div class="sel" style="max-width:320px">Καμία</div>' +
      '<span class="lbl">Όνομα</span><div class="inp inp--on" style="max-width:320px">Υπηρεσίες Θ3 και Θ5</div>' +
      '<div class="acts"><button class="btn">Άκυρο</button><button class="btn btn--main">Φτιάξε τον πίνακα</button></div></div></div>';
  };

  // ---------------------------------------------------------------- the page
  kit.shell();
  const changed = S === 'changed' || S === 'own' || S === 'own2' || (V === 'people' && S in TAB_OF);
  const openTab = S in TAB_OF ? TAB_OF[S] : S === 'own' || S === 'own2' ? 1 : -1;
  const PERIOD_SECS = ['Υπηρεσίες', 'Άδειες', 'Ιατρικά', 'Ποινές', 'Κινήσεις', 'Έξοδοι'];
  const roomsOn = kit.VIEWS.rooms.sections.reduce((n, x) => n + x.cols.length, 0);
  const roomsAll = catCount('month')[1] + CAT.people.filter((x) => PERIOD_SECS.includes(x.t)).map(count).reduce((n, c) => n + c[1], 0);
  const [on, all] = V === 'rooms' ? [roomsOn, roomsAll] : catCount(V);
  const filt = S === 'empty' ? '2 όροι' : FILTERED ? '4 όροι' : 'κανένα';
  const bar = [['Γραμμές', view.rowsWord], ['Στήλες', `${on + (S === 'own2' ? 1 : 0)} από ${all + (S === 'own2' ? 1 : 0)}`], ['Φίλτρα', filt], ['Ταξινόμηση', view.sort], ['Περίοδος', 'Δεκέμβριος 2026']];
  const stale = S === 'error';
  el('head').innerHTML =
    `<button class="v-name caret" id="vname">${view.name}</button>` +
    (changed ? '<span class="v-mark">αλλαγμένη</span><button class="btn btn--main">Αποθήκευση</button><button class="btn">Αποθήκευση ως…</button><button class="btn btn--quiet">Πάρ\' το πίσω</button>' : '') +
    `<span class="sp"></span><span class="asof" ${stale ? 'style="color:var(--warn);font-weight:600"' : ''}>Στοιχεία ως Τρί 22/12/2026 ${stale ? '09:12' : '09:41'}</span>` +
    (S === 'views' ? viewsPop() : '');
  el('say').innerHTML = S === 'empty' ? '' : S === 'loading'
    ? '<li class="wait" style="color:var(--ink2)">Οι προτάσεις βγαίνουν μόλις μετρηθούν όλες οι στήλες</li>'
    : view.say.map((s) => `<li>${s}</li>`).join('');
  el('bar').innerHTML = bar.map((b, i) => `<button class="btn caret${i === openTab ? ' btn--on' : ''}">${b[0]} <b>${b[1]}</b></button>`).join('') +
    (V === 'rooms' ? `<button class="btn${S === 'turn' ? ' btn--on' : ''}">Γραμμές ⇄ Στήλες</button>` : '');
  const o = { open: S === 'hmenu' || S === 'mean' ? 'Ελεύθεροι' : S === 'own' ? '% ΣΚ' : S === 'own2' ? 'Βάρος ανά 30 μέρες' : '', hi: S === 'who' ? [23, 'f'] : S === 'mean' ? [22, 'free'] : null,
    load: S === 'own2', turn: S === 'turn', none: S === 'empty', dim: false, wait: S === 'loading' ? ['diff', 'last', 'pct'] : [] };
  const table = V === 'people' ? peopleTable(o) : V === 'rooms' ? roomsTable(o) : monthTable(o);
  const state = S === 'empty'
    ? '<div class="state"><h4>Κανένας στρατιώτης με αυτά τα φίλτρα</h4><div class="rowx"><span class="chip">Θάλαμος: Θ3 <i>×</i></span><span class="chip">Υπηρεσίες: 0 <i>×</i></span></div>' +
      '<p>Στον Θ3 όλοι έχουν τουλάχιστον μία υπηρεσία τον Δεκέμβριο</p><button class="btn">Βγάλε όλα τα φίλτρα</button></div>'
    : '';
  el('body').innerHTML = `<div class="tw" id="tw">${table}${state}</div>` + panel();
  if (stale) el('body').insertAdjacentHTML('beforebegin', '<div class="alert" role="alert"><span><b>Ο πίνακας δεν ανανεώθηκε.</b> Βλέπεις τα στοιχεία όπως ήταν στις 09:12</span><button class="btn">Ξαναδοκίμασε</button></div>');
  el('dock').innerHTML = '<span class="seg"><span class="on">Πίνακας</span><span>Γράφημα</span></span>' +
    (S === 'loading' ? '<span class="busy"><i></i>Μετρά τις υπηρεσίες του Δεκεμβρίου · 4 από 7 στήλες</span><button class="btn btn--quiet">Σταμάτα</button>'
      : `<span class="asof">${S === 'empty' ? '0 από 139 στρατιώτες' : FILTERED ? shown.length + ' από 139 στρατιώτες' : view.count + (V === 'people' ? ' · 2 κρυμμένοι με το χέρι' : '')}</span>`) +
    '<span class="sp"></span><button class="btn">Αποθήκευση σε Excel</button><button class="btn">Εκτύπωση</button><button class="btn">Βάλ\' το σε έντυπο…</button>';
  if (S === 'new') document.body.insertAdjacentHTML('beforeend', newDlg());

  const tw = el('tw');
  if (V === 'month') kit.showToday();
  if (S === 'own' || S === 'own2') tw.scrollLeft = 9999;
  if (S === 'hmenu') {
    const th = Array.from(document.querySelectorAll('.tb thead tr.hd th')).find((x) => x.dataset.col === 'Ελεύθεροι');
    const main = document.querySelector('.main');
    main.insertAdjacentHTML('beforeend', headPop());
    const a = th.getBoundingClientRect();
    const m = main.getBoundingClientRect();
    const pop = el('hpop');
    pop.style.left = Math.min(a.left - m.left, m.width - 290) + 'px';
    pop.style.top = a.bottom - m.top + 4 + 'px';
  }
})();
