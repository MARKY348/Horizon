// Lecture d'un relevé bancaire PDF, entièrement dans le navigateur : le fichier n'est envoyé nulle part.
// extraire() lit les mots et leur position ; analyser() ne ressort que les lignes d'opérations.
const VPDF = '6.5.438';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pad = n => String(n).padStart(2, '0');

export async function extraire(octets) {
  const pdfjs = await import('./pdf.min.js?v=' + VPDF);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js?v=' + VPDF, import.meta.url).href;
  const tache = pdfjs.getDocument({data: octets, disableFontFace: true, verbosity: 0});
  try {
    const doc = await tache.promise, pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), vue = page.getViewport({scale: 1}).transform, items = [];
      for (const it of (await page.getTextContent()).items) {
        if (!it.str || !it.str.trim()) continue;
        const t = pdfjs.Util.transform(vue, it.transform);
        if (t[0] <= 0 || Math.abs(t[1]) > .1 * t[0]) continue; // texte vertical (codes en marge)
        items.push({s: it.str, x: t[4], y: t[5], l: it.width, h: Math.hypot(t[2], t[3]) || 8});
      }
      pages.push(items);
    }
    return pages;
  } finally { tache.destroy(); }
}

/* ---------- mots et lignes ---------- */
function enLignes(items) {
  const mots = [], vus = new Set();
  for (const it of items) {
    const cle = it.s + '|' + Math.round(it.x) + '|' + Math.round(it.y); if (vus.has(cle)) continue; vus.add(cle);
    const pas = it.l / it.s.length;
    for (const m of it.s.matchAll(/\S+/g)) mots.push({s: m[0], x: it.x + m.index * pas, d: it.x + (m.index + m[0].length) * pas, y: it.y, h: it.h});
  }
  mots.sort((a, b) => a.y - b.y);
  const lignes = [];
  for (const m of mots) { const l = lignes[lignes.length - 1]; if (l && m.y - l.y <= 3) l.mots.push(m); else lignes.push({y: m.y, mots: [m]}); }
  for (const l of lignes) {
    l.mots.sort((a, b) => a.x - b.x);
    const r = [];
    for (const m of l.mots) { const p = r[r.length - 1]; if (p && m.x - p.d < .12 * m.h && m.x - p.d > -.5 * m.h) { p.s += m.s; p.d = Math.max(p.d, m.d); } else r.push({...m}); }
    l.mots = r; l.txt = r.map(m => m.s).join(' ');
  }
  return lignes;
}

/* ---------- dates et montants ---------- */
const MOIS = {janvier: 1, january: 1, janv: 1, jan: 1, fevrier: 2, february: 2, fevr: 2, fev: 2, feb: 2, mars: 3, march: 3, mar: 3, avril: 4, april: 4, avr: 4, apr: 4, mai: 5, may: 5, juin: 6, june: 6, jun: 6, juillet: 7, july: 7, juil: 7, jul: 7, aout: 8, august: 8, aug: 8, aou: 8, septembre: 9, september: 9, sept: 9, sep: 9, octobre: 10, october: 10, oct: 10, novembre: 11, november: 11, nov: 11, decembre: 12, december: 12, dec: 12};
const M = '(' + Object.keys(MOIS).join('|') + ')';
const RE_MJ = new RegExp('^' + M + '\\.?[ \\-/]?(\\d{1,2})(?:,? ?(20\\d\\d))?$'), RE_JM = new RegExp('^(\\d{1,2})(?:er)?[ \\-/]?' + M + '\\.?(?:[ \\-/,]+(20\\d\\d)|[\\-/](\\d\\d))?$');
function dateDe(t) {
  let m; t = norm(t);
  const ok = o => o.mo >= 1 && o.mo <= 12 && o.jr >= 1 && o.jr <= 31 ? o : null;
  if (m = t.match(RE_MJ)) return ok({k: 'm', mo: MOIS[m[1]], jr: +m[2], a: +m[3] || 0});
  if (m = t.match(RE_JM)) return ok({k: 'm', mo: MOIS[m[2]], jr: +m[1], a: +m[3] || (m[4] ? 2000 + +m[4] : 0)});
  if (m = t.match(/^(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})$/)) return ok({k: 'm', a: +m[1], mo: +m[2], jr: +m[3]});
  if (m = t.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](20\d\d|\d\d))?$/)) return +m[1] && +m[2] && Math.max(+m[1], +m[2]) <= 31 && Math.min(+m[1], +m[2]) <= 12 ? {k: 'n', p: +m[1], q: +m[2], a: m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : 0} : null;
  if (m = t.match(/^(\d\d) (\d\d)(?: (20\d\d))?$/)) return +m[1] && +m[2] && Math.max(+m[1], +m[2]) <= 31 && Math.min(+m[1], +m[2]) <= 12 ? {k: 'e', p: +m[1], q: +m[2], a: +m[3] || 0} : null;
  return null;
}
const RE_ARG = /^([-−–(]?) ?\$? ?([-−–]?) ?((?:\d{1,3}(?:[ ,.'’\u00a0]\d{3})+|\d+)[.,]\d{2}) ?\$? ?(\)|[-−–+]|cr|ct|dr|dt)? ?\$?$/i;
function suites(mots, max, ecart, lire) { // plus longue suite de mots voisins que « lire » reconnaît
  const out = [];
  for (let i = 0; i < mots.length; i++) {
    let fin = i; while (fin + 1 < mots.length && fin - i + 1 < max && mots[fin + 1].x - mots[fin].d < ecart * mots[fin].h) fin++;
    for (let j = fin; j >= i; j--) { const v = lire(mots.slice(i, j + 1).map(m => m.s).join(' '), mots[j + 1]); if (v) { out.push({...v, i, j, x: mots[i].x, d: mots[j].d}); i = j; break; } }
  }
  return out;
}
function lireLigne(l) {
  l.dates = suites(l.mots, 4, 1.6, dateDe);
  l.args = suites(l.mots, 5, .75, (t, suivant) => {
    const m = t.match(RE_ARG); if (!m || suivant && /^%/.test(suivant.s)) return null;
    const f = (m[4] || '').toLowerCase();
    return {c: +m[3].replace(/\D/g, ''), neg: !!(m[2] || /[-−–(]/.test(m[1]) || /^[-−–]$/.test(f)), marque: f};
  });
  for (const a of l.args) { const m = l.mots[a.j]; if (/^(cr|ct|dr|dt|\$|[-−–+)])$/i.test(m.s) && a.j > a.i) { let k = a.j; while (k > a.i && !/\d/.test(l.mots[k].s)) k--; a.d = l.mots[k].d; } }
}

/* ---------- période du relevé ---------- */
function fullDates(t) {
  const out = [];
  for (const m of t.matchAll(new RegExp('\\b(?:' + M + '\\.? ?\\d{1,2},? ?20\\d\\d|\\d{1,2}(?:er)?[ \\-]?' + M + '\\.?,?[ \\-]?20\\d\\d|20\\d\\d[-/.]\\d{1,2}[-/.]\\d{1,2})\\b', 'g'))) { const d = dateDe(m[0].replace(/ +/g, ' ')); if (d && d.a) out.push({i: m.index, f: m.index + m[0].length, iso: d.a + '-' + pad(d.mo) + '-' + pad(d.jr)}); }
  for (const m of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/g)) { const [p, q] = [+m[1], +m[2]]; const [mo, j] = p > 12 ? [q, p] : q > 12 ? [p, q] : [q, p]; if (mo >= 1 && mo <= 12 && j >= 1) out.push({i: m.index, f: m.index + m[0].length, iso: m[3] + '-' + pad(mo) + '-' + pad(j)}); }
  return out.sort((a, b) => a.i - b.i);
}
function finPeriode(t) {
  const ds = fullDates(t); if (!ds.length) return null;
  const avant = (d, n) => t.slice(Math.max(0, d.i - n), d.i);
  const plage = ds.find(d => /(\bto|\bau|\bthrough|\ba|-|–|—) *$/.test(avant(d, 12)) && (/\b(from|du|period|periode|releve|statement)\b/.test(avant(d, 70))));
  if (plage) return plage.iso;
  const rel = ds.find(d => /(statement|closing|releve|cloture|fermeture)[^.]{0,30}$/.test(avant(d, 45)) && !/(due|echeance)/.test(avant(d, 45)));
  if (rel) return rel.iso;
  const reste = ds.filter(d => !/(due|echeance|payable|avant le|expir)[^.]{0,20}$/.test(avant(d, 35))).map(d => d.iso).sort();
  return reste[reste.length - 1] || null;
}

/* ---------- analyse ---------- */
const RE_SOLDE = /^(solde|opening|closing|previous|starting|ending|balance (brought )?forward|sous[- ]?total|sub[- ]?total|total|report)\b/;
const RE_PAIE = /\b(payment|paiement)\b.*\b(thank you|merci|received|recu|autorise|automatique|internet|caisse)\b|^(payment|paiement)s?$|^(automatic|pre-?authori[sz]ed) payment/;
function role(m) {
  m = norm(m).replace(/[^a-z]/g, '');
  if (/^(retraits?|debits?|withdrawals?|withdrawn|deducted)$/.test(m)) return 'deb';
  if (/^(depots?|credits?|deposits?|deposited|added)$/.test(m)) return 'cre';
  if (/^(soldes?|balances?)$/.test(m)) return 'sol';
  if (/^(frais|fees?)$/.test(m)) return 'frais';
  if (/^(montants?|amounts?|sommes?)$/.test(m)) return 'mnt';
  if (/^(dates?|jj|jour|day|descriptions?|details?|libelles?|transactions?|operations?|activity|marchands?|merchants?)$/.test(m)) return 'autre';
  return null;
}
const NOMS = {deb: 'Retrait', cre: 'Dépôt', sol: 'Solde', frais: 'Frais', mnt: 'Montant', x: 'Montants'};
const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

export function analyser(pages, auj = aujourdhui()) {
  const P = pages.map(enLignes), toutes = [];
  P.forEach((ls, p) => ls.forEach(l => { l.p = p; lireLigne(l); toutes.push(l); }));
  const nMots = toutes.reduce((s, l) => s + l.mots.length, 0);
  if (nMots < 15) return {rows: [], raison: 'image'};
  const texte = norm(toutes.map(l => l.txt).join('\n'));

  // Colonne des dates : celle qui revient sur le plus de lignes portant un montant
  const grappes = genre => {
    const g = [];
    for (const l of toutes) for (const d of l.dates) { if ((d.k === 'e') !== genre) continue; let c = g.find(c => Math.abs(c.x - d.x) <= 14); if (!c) g.push(c = {x: d.x, v: 0, n: 0}); c.n++; c.v += l.args.length ? 1 : .3; }
    const max = Math.max(0, ...g.map(c => c.v)); return {max, c: g.filter(c => c.v >= .7 * max).sort((a, b) => a.x - b.x)[0]};
  };
  const ga = grappes(false), gb = grappes(true), col = gb.max >= 3 && gb.max > ga.max ? gb.c : ga.c || (gb.max >= 2 ? gb.c : null);
  if (!col) return {rows: [], raison: 'aucune'};
  const genreE = col === gb.c;
  for (const l of toutes) { l.d1 = l.dates.find(d => (d.k === 'e') === genreE && Math.abs(d.x - col.x) <= 14) || null; if (l.d1) { const n = l.dates[l.dates.indexOf(l.d1) + 1]; l.d2 = n && n.i === l.d1.j + 1 ? n : null; } }
  const datees = toutes.filter(l => l.d1);

  // Colonnes de montants : alignées à droite, dans la hauteur du tableau
  const bandes = P.map(ls => { const r = ls.filter(l => l.d1); return r.length ? [r[0].y, r[r.length - 1].y + 45] : null; });
  let cols = [];
  for (const l of toutes) { const b = bandes[l.p]; if (!b || l.y < b[0] || l.y > b[1]) continue; for (const a of l.args) { let c = cols.find(c => Math.abs(c.d - a.d) <= 8); if (!c) cols.push(c = {d: a.d, g: a.x, n: 0, r: null}); c.n++; c.g = Math.min(c.g, a.x); } }
  cols.sort((a, b) => a.d - b.d);
  const entetes = [], annexes = []; // annexes : colonnes « Code » et « Catégorie », hors de la description
  P.forEach((ls, p) => {
    const b = bandes[p]; if (!b) return;
    const haut = ls.filter(l => l.y < b[0] && l.y > b[0] - 90).reverse();
    const ref = haut.find(l => new Set(l.mots.map(m => role(m.s)).filter(Boolean)).size >= 2 && !l.args.length); if (!ref) return;
    entetes[p] = ref.y;
    for (const l of haut) { if (l.y < ref.y - 26 || l.y > ref.y + 10 || l.args.length) continue;
      for (const m of l.mots) {
        if (/^codes?$/.test(norm(m.s))) annexes.push([m.x - 6, m.d + 6]); else if (/^(spend|categor(y|ies?))$/.test(norm(m.s))) annexes.push([m.x - 6, m.d + 60]);
        const r = role(m.s); if (!r || r === 'autre') continue;
        const dist = c => m.d < c.g ? c.g - m.d : m.x > c.d ? m.x - c.d : 0, c = [...cols].sort((a, b) => dist(a) - dist(b) || Math.abs(a.d - m.d) - Math.abs(b.d - m.d))[0];
        if (c && dist(c) < 30 && (!c.r || c.r === 'mnt')) c.r = r; } }
  });
  const mnts = cols.filter(c => c.r === 'mnt').sort((a, b) => b.n - a.n); mnts.slice(1).forEach(c => c.r = null);
  if (cols.some(c => c.r === 'deb' || c.r === 'cre')) mnts.forEach(c => c.r = null);
  const enTete = cols.some(c => ['deb', 'cre', 'mnt'].includes(c.r));
  cols = cols.filter(c => enTete ? c.r : c.n >= Math.max(1, .15 * datees.length)); cols.forEach(c => c.r = c.r || 'x');
  if (!cols.length) return {rows: [], raison: 'aucune'};
  const colDe = a => cols.find(c => Math.abs(c.d - a.d) <= 8);

  // Lignes d'opérations
  const carte = !cols.some(c => ['deb', 'cre', 'sol'].includes(c.r)) && /(paiement|versement) minimum|minimum payment|credit limit|limite de credit|cash advances?|avances? (de fonds|en argent)/.test(texte);
  const args = l => l.args.map(a => ({...a, col: colDe(a)})).filter(a => a.col);
  const milieu = datees.filter(l => { const a = args(l); return a.length && a[0].x < l.d1.x; }).length > datees.length / 2;
  const libelle = (l, a, xMin) => { const droite = a.length ? a[0].x : Math.min(...cols.map(c => c.g)); return l.mots.filter((m, i) => (l.d1 && !milieu ? i > (l.d2 || l.d1).j : m.x >= xMin) && m.x < droite - 1 && !annexes.some(([g, d]) => m.x >= g && m.x <= d) && !(milieu && l.d1 && i >= l.d1.i && i <= l.d1.j)); };
  const debuts = datees.map(l => libelle(l, args(l), 0)[0]?.x).filter(x => x != null).sort((a, b) => a - b), xDesc = (debuts[debuts.length >> 1] || 0) - 14;
  const dire = ms => ms.map(m => m.s).join(' ').replace(/ \d+([.,]\d+)? ?%$/, '').trim(), flux = a => a.filter(x => x.col.r !== 'sol' && x.col.r !== 'frais');
  const R = []; let attente = null, der = null;
  for (const l of toutes) {
    if (attente && (attente.p !== l.p || l.y - attente.y > 40)) attente = null;
    const a = args(l), f = flux(a), desc = dire(libelle(l, a, xDesc)), nd = norm(desc), solde = a.find(x => x.col.r === 'sol');
    if (l.d1) {
      attente = null;
      if (RE_SOLDE.test(nd)) { if (a.length) R.push({solde: (solde || a[a.length - 1]), p: l.p}); der = {d1: l.d1, d2: l.d2, p: l.p, y: l.y}; continue; }
      der = {d1: l.d1, d2: l.d2, p: l.p, y: l.y};
      if (!f.length) { if (desc) attente = {...der, desc}; continue; }
      R.push({d1: l.d1, d2: l.d2, desc, a, solde, p: l.p});
    } else if (f.length) {
      if (attente && !RE_SOLDE.test(nd)) { R.push({d1: attente.d1, d2: attente.d2, desc: (attente.desc + ' ' + desc).trim(), a, solde, p: l.p}); attente = null; der.y = l.y; }
      else if (!carte && der && /[a-z]{2}/.test(nd) && !/\b(sous-total|subtotal|total|solde|balance)\b/.test(nd) && (der.p === l.p ? l.y - der.y <= 40 : entetes[l.p] != null && l.y > entetes[l.p] && l.y - entetes[l.p] < 60)) { R.push({d1: der.d1, d2: der.d2, desc, a, solde, p: l.p}); der = {...der, p: l.p, y: l.y}; }
      else if (solde && RE_SOLDE.test(nd)) R.push({solde, p: l.p});
    } else if (solde && RE_SOLDE.test(nd)) R.push({solde, p: l.p});
    else if (attente && desc && !a.length) { attente.desc += ' ' + desc; attente.y = l.y; }
    else if (!carte && der && der.p === l.p && desc && l.y - der.y <= 16) der.y = l.y;
  }
  const ops = R.filter(r => r.d1); if (!ops.length) return {rows: [], raison: 'aucune'};

  // Années et ordre jour/mois
  const fin = finPeriode(texte), borne = fin || auj, limite = new Date(Date.parse(borne) + 7 * 864e5).toISOString().slice(0, 10), debut = new Date(Date.parse(borne) - 75 * 864e5).toISOString().slice(0, 10);
  const iso = (d, moisAvant) => {
    let {mo, jr: j, a} = d; if (d.k !== 'm') [mo, j] = moisAvant ? [d.p, d.q] : [d.q, d.p];
    if (mo > 12 || j > 31) return null;
    const md = '-' + pad(mo) + '-' + pad(j); if (!a) { a = +limite.slice(0, 4); if (a + md > limite) a--; }
    return a + md;
  };
  let moisAvant = false;
  if (ops.some(r => r.d1.k !== 'm')) {
    const note = b => ops.reduce((s, r) => { const d = iso(r.d1, b); return s + (!d ? -5 : d >= debut && d <= limite ? 1 : 0); }, 0), x = note(true), y = note(false);
    moisAvant = x !== y ? x > y : /\bmm ?[-/]? ?(jj|dd)\b|\bm +j\b/.test(texte);
  }

  // Sens des montants, vérifié avec le solde quand le relevé en donne un
  const seul = c => cols.filter(x => x.r === c)[0];
  if (!enTete) {
    const ens = (a, b) => ops.filter(r => r.a.some(x => x.col === a) && r.a.some(x => x.col === b)).length, N = ops.length;
    if (cols.length > 1 && ops.filter(r => r.a.some(x => x.col === cols[cols.length - 1])).length >= .5 * N && ops.every(r => r.a.length > 1 || r.a[0].col !== cols[cols.length - 1])) { cols[cols.length - 1].r = 'sol'; ops.forEach(r => r.solde = r.a.find(x => x.col.r === 'sol')); }
    const c = cols.filter(x => x.r === 'x').sort((a, b) => b.n - a.n);
    if (c.length > 1 && !ens(c[0], c[1]) && c[0].n + c[1].n >= .9 * N) { const [g, d] = [c[0], c[1]].sort((a, b) => a.d - b.d); g.r = 'deb'; d.r = 'cre'; }
    else if (c[0]) c[0].r = 'mnt';
  }
  const val = r => { let v = 0; for (const x of r.a) { if (x.col.r === 'deb') v -= x.c; else if (x.col.r === 'cre') v += x.c; else if (x.col.r === 'mnt') v += x.v; } return v; };
  for (const r of ops) for (const x of r.a) x.v = x.neg || (carte ? /^c[rt]$/.test(x.marque) : /^d[rt]$/.test(x.marque)) ? -x.c : x.c;
  if (carte) for (const r of ops) if (RE_PAIE.test(norm(r.desc))) for (const x of r.a) if (x.col.r === 'mnt') x.v = -Math.abs(x.v);
  const soldeDe = r => r.solde ? (r.solde.neg || /^d[rt]$/.test(r.solde.marque) ? -r.solde.c : r.solde.c) : null;
  const l1 = iso(ops[0].d1, moisAvant), l2 = iso(ops[ops.length - 1].d1, moisAvant), suite = l1 > l2 ? [...R].reverse() : R;
  const controle = corriger => {
    let prec = null, cumul = 0, lot = [], bon = 0, tot = 0;
    for (const r of suite) {
      if (r.d1) { cumul += val(r); lot.push(r); }
      const s = soldeDe(r); if (s == null) continue;
      if (prec != null && lot.length) {
        tot++; const x = lot.length === 1 && lot[0].a.find(x => x.col.r === 'mnt');
        if (corriger && x && Math.abs(s - prec) === x.c) { x.v = s - prec; bon++; } else if (s - prec === cumul) bon++;
      }
      prec = s; cumul = 0; lot = [];
    }
    return {bon, tot};
  };
  let ctl = controle(!carte && !!seul('mnt') && !!seul('sol'));
  if (!enTete && seul('deb') && seul('cre') && ctl.tot) { const [d, c] = [seul('deb'), seul('cre')]; d.r = 'cre'; c.r = 'deb'; const k = controle(false); if (k.bon > ctl.bon) ctl = k; else { d.r = 'deb'; c.r = 'cre'; } }
  const verifie = ctl.tot >= 1 && ctl.bon === ctl.tot, douteux = ctl.tot >= 1 && ctl.bon < ctl.tot;
  const mnt = seul('mnt'), aucunNeg = mnt && !ops.some(r => r.a.some(x => x.col === mnt && x.v < 0));
  const inverse = !!mnt && (carte || !seul('sol') && !!aucunNeg);
  const sens = !mnt || carte || !aucunNeg || verifie;

  // Tableau remis à l'appli : date(s), description, montants. Rien d'autre ne sort d'ici.
  const avec2 = ops.some(r => r.d2), dd = avec2 ? 2 : 1;
  const rows = ops.map(r => [iso(r.d1, moisAvant) || '', ...(avec2 ? [r.d2 ? iso(r.d2, moisAvant) || '' : ''] : []), r.desc, ...cols.map(c => { const x = r.a.find(x => x.col === c); return x ? ((c.r === 'sol' && r.solde === x ? soldeDe(r) : x.v) / 100).toFixed(2) : ''; })]);
  const ex = i => { const v = rows.map(r => r[i]).find(Boolean); return v ? ` (ex. ${i >= dd + 1 ? v.replace('.', ',') : v})` : ''; };
  const head = [avec2 ? 'Date de l\'opération' : 'Date', ...(avec2 ? ['Date d\'inscription'] : []), 'Description', ...cols.map(c => NOMS[c.r])].map((h, i) => i === dd ? h : h + ex(i));
  const pos = r => { const i = cols.findIndex(c => c.r === r); return i < 0 ? -1 : dd + 1 + i; };
  return {rows, head, map: {d: 0, l: dd, m: pos('mnt'), deb: pos('deb'), cre: pos('cre')}, inverse, carte, annee: !!fin || ops.every(r => r.d1.a), verifie, douteux, sur: (enTete || verifie) && sens && !douteux,
    sig: 'pdf:' + (carte ? 'c' : 'b') + ':' + [col.x, ...cols.map(c => c.d)].map(x => Math.round(x / 10)).join(',')};
}
