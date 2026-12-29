// Dépense prévue : vraie dépense du mois, mais le budget de sa catégorie monte du montant prévu ce mois-là. Usage : node tests/budget-ajuste.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
// Le code de la page est dans un bloc : X y donne accès
const PAGE = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8').replace(/\}\s*<\/script>\s*<\/body>/, m => ';window.X=s=>eval(s);' + m);
const E = (p, f, a) => p.evaluate(([s, a]) => X('(' + s + ')')(a), [f.toString(), a]);
// Fausse base qui garde vraiment les opérations et les documents (window.B)
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace('from:()=>chaine()', 'from:t=>table(t)')
  .replace('const E=', `window.B={operations:new Map(),documents:new Map()};for(const o of window.OPS||[])B.operations.set(o.id,{...o,supprime:false});for(const [k,d] of Object.entries(window.DOCS||{}))B.documents.set(k,{cle:k,donnees:d});
const table=t=>{const T=B[t];if(!T)return chaine();const cle=r=>t==='documents'?r.cle:r.id;let id=null,maj=null;const q={select:()=>q,order:()=>q,range:()=>q,eq:(c,v)=>{if(c==='id')id=v;return q},update:o=>{maj=o;return q},upsert:async r=>{r=JSON.parse(JSON.stringify(r));if(window.REFUS)return {error:new Error('refus')};T.set(cle(r),r);return {error:null}},then:ok=>{if(maj&&T.has(id))Object.assign(T.get(id),maj);return ok({data:[...T.values()],error:null})}};return q};
const E=`);
let rates = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const ouvrir = async (ops, docs, l = 390) => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, timezoneId: 'America/Toronto', deviceScaleFactor: process.env.PHOTO ? 2 : 1})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-24T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); if (!process.env.PHOTO) await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    await p.goto(url + '#accueil'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const aller = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); };
  const photo = (p, n) => process.env.PHOTO ? p.screenshot({path: `${process.env.PHOTO}-${n}.png`, style: '#toast{visibility:hidden}'}) : null;
  const op = (id, montant, date, note = '', plus = {}) => ({id, donnees: {type: 'dep', cat: 'transport', montant, date, note, cree: date, ...plus}});
  const cats = [{id: 'transport', nom: 'Transport', type: 'dep', plafond: 30000}, {id: 'epicerie', nom: 'Épicerie', type: 'dep', plafond: 20000}, {id: 'salaire', nom: 'Salaire', type: 'rev', plafond: 0}, {id: 'voy', nom: 'Voyage travail', type: 'dep', plafond: 0, hors: true}];
  const cpt = {id: 'c1', nom: 'Chèque', type: 'cheque', genre: 'actif', ajust: [{date: '2026-11-30', ts: '', montant: 100000}]};
  const paie = op('pa', 50000, '2026-12-01', 'Paie', {type: 'rev', cat: 'salaire', compte: 'c1', cpt: 1});
  const im = (m, plus = {}) => op('im', m, '2026-12-10', 'SAAQ', {compte: 'c1', cpt: 1, prv: 'a1', prvDe: '2026-12', ...plus});
  const docs = (anns, recs = []) => ({reglages: {cats}, comptes: {items: [cpt]}, annuelles: {items: anns}, recurrents: {items: recs}}), A1 = {id: 'a1', nom: 'Immatriculation', montant: 36200, mois: 12};
  const bud = (p, m = 12, c = 'transport') => E(p, ([m, c]) => prevuParCat(2026, m).get(c) || 0, [m, c]), dispo = p => E(p, () => totauxBudget(txPeriode(2026, 12)).dispo);
  const tient = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const cas = [];
  // L'exemple de Marc : 500 $ de revenu, 362 $ d'immatriculation prévue, budget Transport habituel de 300 $
  for (const l of [390, 1280]) cas.push(async () => {
    const V = (ok, t) => v(ok, l + ' : ' + t), p = await ouvrir([paie, im(36200)], docs([A1]), l);
    V(await dispo(p) === 13800 && /138 \$/.test(await N(p, '#accDispo')) && /362 \$/.test(await N(p, '#accDep')), '500 − 362 = 138 $ disponibles, 362 $ dépensés');
    V(/55 %.*362 \$ sur 662 \$.*reste 300 \$.*Budget ajusté : 300 \$ \+ 362 \$ prévus/.test(await N(p, '#cBud')) && !/Dépassé/.test(await N(p, '#cBud')) && !/budget dépassé/.test(await N(p, '#accRap')) && await tient(p), 'accueil : budget Transport 300 + 362, aucun dépassement'); await photo(p, l + '-accueil');
    V(await bud(p, 11) === 0 && await bud(p, 12, 'epicerie') === 0, 'seulement ce mois-là et cette catégorie');
    await aller(p, 'mois'); V(/362 \$/.test(await N(p, '#tDep')) && /362 \$ dépensé sur 862 \$/.test(await N(p, '#budCap')) && /Budget ajusté/.test(await N(p, '#parCat')) && /SAAQ.*· prévue/.test(await N(p, '#ops')) && !/Mets de côté/.test(await N(p, '#v-mois')) && await tient(p), 'page Mois : total des budgets ajusté'); await p.locator('#budCap').scrollIntoViewIfNeeded(); await photo(p, l + '-mois');
    await aller(p, 'rapports'); await p.click('#rrType [data-v=mois]'); V(/sur 662 \$/.test(await N(p, '#rrApercu')) && await E(p, () => creerPDF(donneesRapport()).length > 500) && await tient(p), 'rapport du mois et PDF');
    await p.click('#rrType [data-v=annee]'); V(await E(p, () => { const D = donneesRapport(); return D.dep.find(x => x.id === 'transport').b === 30000 * 12 + 36200 && creerPDF(D).length > 500; }), 'rapport de l\'année : × 12 + prévu');
    await p.context().close();
  });
  const un = (ops, d, f, l) => cas.push(async () => { const p = await ouvrir(ops, d, l); await f(p); await p.context().close(); });
  un([paie, im(70000)], docs([A1]), async p => { v(/dépassé de 38 \$/.test(await N(p, '#cBud')) && await dispo(p) === -20000, 'plus cher que 300 + 362 : dépassement normal'); await aller(p, 'mois'); v(/prévue, 338 \$ de plus/.test(await N(p, '#ops')), 'le surplus est écrit sur l\'opération'); });
  un([im(30000)], docs([A1]), async p => v(await bud(p) === 36200, 'moins cher que prévu : le budget garde le montant prévu'));
  un([paie, im(36200, {prv: undefined, prvDe: undefined})], docs([]), async p => v(await bud(p) === 0, 'dépense ordinaire : budget habituel'));
  un([im(30000, {prvM: 36200}), op('i2', 4000, '2026-12-11', '', {prv: 'a1', prvDe: '2026-12', prvM: 36200})], docs([{...A1, montant: 90000}]), async p => v(await bud(p) === 36200, 'payée en deux parties : le prévu ne compte qu\'une fois, montant changé ensuite sans effet'));
  un([im(4000, {cat: 'voy'}), op('v', 5000, '2026-12-05', '', {prv: 'v1', prvDe: '2026-12'})], docs([A1, {id: 'v1', nom: 'x', montant: 5000, tous: 1, prevus: ['2026-12']}]), async p => v(await bud(p) === 0 && await bud(p, 12, 'voy') === 0, 'hors budget ou variable de chaque mois : pas d\'ajustement'));
  const rec = (id, plus) => ({id, type: 'dep', cat: 'transport', montant: 40000, note: id, jour: 20, debut: '2026-12', ignores: [], ...plus});
  un([paie], docs([], [rec('an', {tous: 1, unite: 'an', ech: '2026-12-20'}), rec('sem', {tous: 2, unite: 'sem', ech: '2026-12-20'}), rec('men', {})]), async p => {
    v(await bud(p) === 40000 && await E(p, () => finMoisPrevue(2026, 12).fin) === 50000 - 120000, 'récurrente annuelle : ajuste le budget, pas celles aux 2 semaines ou du mois ; prévision réelle');
    await E(p, async () => { for (const r of st.recs.flatMap(r => lignesRec(r, '2026-12'))) await ajouterRec(r); }); await p.waitForTimeout(150); v(await bud(p) === 40000, 'une fois ajoutées : même budget'); });
  // choisir la catégorie, budget ajusté avant le paiement, payer, modifier
  for (const l of [390, 1280]) un([paie], docs([A1]), async p => {
    v(await bud(p) === 0, l + ' : sans catégorie, rien à ajuster'); await aller(p, 'recurrentes'); await p.selectOption('#ac-a1', 'transport'); await p.locator('#annEdit').scrollIntoViewIfNeeded(); await photo(p, l + '-annuelle'); v(await tient(p), l + ' : aucun débordement');
    await p.click('#annSave'); await p.waitForTimeout(150); v(await bud(p) === 36200 && await p.evaluate(() => { const a = B.documents.get('annuelles').donnees.items[0]; return a.cat === 'transport' && a.mois === 12; }), l + ' : catégorie enregistrée, budget ajusté avant même le paiement');
    await aller(p, 'mois'); await p.click('#recBox [data-paye]'); v(await p.inputValue('#pCat') === 'transport', l + ' : catégorie proposée au paiement'); await p.selectOption('#pCpt', 'c1'); await p.click('#pOk'); await p.waitForTimeout(150);
    v(await bud(p) === 36200 && await dispo(p) === 13800, l + ' : payée, même budget, 138 $ disponibles');
    const lire = () => p.evaluate(() => [...B.operations.values()].map(r => r.donnees).find(x => x.prv)); await p.click('#ops [data-id]:has-text("Immatriculation")'); await p.fill('#fNote', 'SAAQ'); await p.click('#feuille [type=submit]'); await p.waitForTimeout(150); const t = await lire(); v(t.note === 'SAAQ' && t.prvM === 36200, l + ' : modifier l\'opération garde le montant prévu');
  }, l);
  // choisir le compte qui paie (1.32.2)
  for (const l of [390, 1280]) cas.push(async () => {
    const d = docs([{...A1, cat: 'transport'}]); d.comptes.items.push({...cpt, id: 'c2', nom: 'Conjoint', ajust: [{date: '2026-11-30', ts: '', montant: 10000}]});
    const V = (ok, t) => v(ok, l + ' : ' + t), p = await ouvrir([paie], d, l), it = () => p.evaluate(() => B.documents.get('annuelles').donnees.items[0]);
    await aller(p, 'recurrentes'); V(await p.inputValue('#ak-a1') === '', 'compte : rien de choisi au départ'); await p.selectOption('#ak-a1', 'c2'); await p.locator('#annEdit').scrollIntoViewIfNeeded(); V(await tient(p), 'compte : aucun débordement'); await photo(p, l + '-compte');
    await p.click('#annSave'); await p.waitForTimeout(150); const a = await it(); V(a.compte === 'c2' && a.cat === 'transport' && a.mois === 12 && await p.inputValue('#ak-a1') === 'c2', 'compte enregistré, le reste intact');
    await aller(p, 'mois'); V(/Attention : Conjoint passerait à -262/.test((await N(p, '#recBox')).replace(/[−–]/, '-')), 'avertit que ce compte va manquer d\'argent');
    await p.click('#fab'); await p.waitForTimeout(150); await p.selectOption('#fPrv', {index: 1}); V(await p.inputValue('#fCpt') === 'c2', 'saisie : ce compte est proposé'); await p.click('#fAnnul');
    await p.click('#recBox [data-paye]'); V(await p.inputValue('#pCpt') === 'c2', '« Payée » : ce compte est proposé'); await p.click('#pOk'); await p.waitForTimeout(150);
    V(await E(p, () => soldeAu(st.cpts[1], auj())) === 10000 - 36200 && await E(p, () => soldeAu(st.cpts[0], auj())) === 150000, 'le montant sort de ce compte seulement');
    await aller(p, 'recurrentes'); await p.selectOption('#ak-a1', ''); await p.click('#annSave'); await p.waitForTimeout(150); V((await it()).compte === '' && await p.inputValue('#ak-a1') === '', '« Je choisirai chaque fois » est respecté');
    await p.context().close();
  });
  await Promise.all(cas.map(f => f()));
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
