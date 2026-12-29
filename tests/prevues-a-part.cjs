// Dépenses prévues comptées à part : ni le disponible ni le budget du mois ; seul le surplus dépasse. Usage : node tests/prevues-a-part.cjs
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
  const cats = [{id: 'transport', nom: 'Transport', type: 'dep', plafond: 30000}, {id: 'epicerie', nom: 'Épicerie', type: 'dep', plafond: 0}, {id: 'salaire', nom: 'Salaire', type: 'rev', plafond: 0}, {id: 'voy', nom: 'Voyage travail', type: 'dep', plafond: 0, hors: true}];
  const cpt = {id: 'c1', nom: 'Chèque', type: 'cheque', genre: 'actif', ajust: [{date: '2026-11-30', ts: '', montant: 100000}]};
  const paie = op('pa', 200000, '2026-12-01', 'Paie', {type: 'rev', cat: 'salaire', compte: 'c1', cpt: 1}), epi = op('ep', 170000, '2026-12-02', '', {cat: 'epicerie', compte: 'c1', cpt: 1}), ess = op('es', 10000, '2026-12-03', 'Essence', {compte: 'c1', cpt: 1});
  const im = (m, plus = {}) => op('im', m, '2026-12-10', 'SAAQ', {compte: 'c1', cpt: 1, prv: 'a1', prvDe: '2026-12', ...plus});
  const docs = (anns, recs = []) => ({reglages: {cats}, comptes: {items: [cpt]}, annuelles: {items: anns}, recurrents: {items: recs}}), A1 = {id: 'a1', nom: 'Immatriculation', montant: 60000, mois: 12};
  const mois = (p, m = 12) => E(p, m => { const t = totauxMois(txPeriode(2026, m)); return [t.dispo, t.dep, t.pv].join(); }, m), couv = (p, id) => E(p, id => couvert({id, ...st.tx.get(id)}), id);
  const tient = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const cas = [];
  // Le cas de Marc, au téléphone et à l'ordinateur : 2000 de revenu, 1800 de dépenses, 600 d'immatriculation prévue
  for (const l of [390, 1280]) cas.push(async () => {
    const V = (ok, t) => v(ok, l + ' : ' + t); let p = await ouvrir([paie, epi, ess], docs([A1]), l);
    V(await E(p, () => finMoisPrevue(2026, 12)) === null && /600 \$ de dépenses prévues ce mois-ci, dont 600 \$ à payer/.test(await N(p, '#accPrvT')) && /200/.test(await N(p, '#accDispo')), 'avant le paiement : annoncée, disponible intact');
    await p.context().close(); p = await ouvrir([paie, epi, ess, im(60000)], docs([A1]), l);
    V(await mois(p) === '20000,180000,60000' && /200/.test(await N(p, '#accDispo')) && !await E(p, () => $('accDispo').classList.contains('neg')), 'payée au montant prévu : 200 $ disponibles, pas dans le rouge');
    V(await p.isVisible('#accPrvL') && /33 %/.test(await N(p, '#cBud')) && !/Dépassé/.test(await N(p, '#cBud')) && /Prévu, compté à part : 600/.test(await N(p, '#cBud')) && await tient(p), 'accueil : Transport à 33 % de son budget, le prévu à part'); await photo(p, l + '-accueil');
    V(!/budget/.test(await N(p, '#accRap')) && await E(p, () => soldeAu(st.cpts[0], auj())) === 100000 + 200000 - 170000 - 10000 - 60000, 'aucun rappel de budget ; le compte montre la vraie sortie');
    V(await E(p, () => totauxBudget(txPeriode(2026)).garde) === -40000, 'l\'année garde la vraie dépense');
    await aller(p, 'mois'); V(/600/.test(await N(p, '#tPrv')) && /1 800/.test(await N(p, '#tDep')) && /SAAQ.*· prévue/.test(await N(p, '#ops')) && !/Mets de côté/.test(await N(p, '#v-mois')) && await tient(p), 'page Mois : ligne à part, plus de « mets de côté »'); await photo(p, l + '-mois');
    await aller(p, 'rapports'); await p.click('#rrType [data-v=mois]'); V(/Prévues, à part/.test(await N(p, '#rrApercu')) && await E(p, () => creerPDF(donneesRapport()).length > 500) && await tient(p), 'rapport du mois et PDF');
    await p.click('#rrType [data-v=annee]'); V(await E(p, () => { const D = donneesRapport(); return D.t.dep === 240000 && D.dep.reduce((a, x) => a + x.v + x.pv, 0) === 240000 && creerPDF(D).length > 500; }), 'rapport de l\'année : total réel');
    await p.context().close();
  });
  const un = (ops, d, f) => cas.push(async () => { const p = await ouvrir(ops, d); await f(p); await p.context().close(); });
  un([paie, epi, ess, im(65000)], docs([A1]), async p => { v(await mois(p) === '15000,185000,60000', 'coûte 650 $ au lieu de 600 $ : seuls 50 $ comptent'); await aller(p, 'mois'); v(/prévue, 50 \$ de plus/.test(await N(p, '#ops')), 'le surplus est écrit sur l\'opération'); await photo(p, 'surplus'); });
  un([paie, epi, ess, im(80000, {prv: undefined, prvDe: undefined})], docs([A1]), async p => v(await mois(p) === '-60000,260000,0', 'dépense non reliée à une prévue : compte comme avant'));
  un([im(60000, {prvM: 60000}), op('i2', 5000, '2026-12-11', '', {prv: 'a1', prvDe: '2026-12', prvM: 60000})], docs([{...A1, montant: 90000}]), async p => v(await couv(p, 'im') === 60000 && await couv(p, 'i2') === 0, 'deux parties : le prévu ne sert qu\'une fois, montant changé pour l\'an prochain sans effet'));
  un([im(60000)], docs([]), async p => v(await couv(p, 'im') === 60000, 'annuelle retirée ensuite : reste prévue'));
  un([im(4000, {cat: 'voy'}), op('v', 5000, '2026-12-05', '', {prv: 'v1', prvDe: '2026-12'})], docs([A1, {id: 'v1', nom: 'x', montant: 5000, tous: 1, prevus: ['2026-12']}]), async p => v(await couv(p, 'im') === 0 && await couv(p, 'v') === 0, 'hors budget ou variable de chaque mois : pas mise à part'));
  const rec = (id, plus) => ({id, type: 'dep', cat: 'transport', montant: 40000, note: id, jour: 20, debut: '2026-12', ignores: [], ...plus});
  un([paie], docs([], [rec('an', {tous: 1, unite: 'an', ech: '2026-12-20'}), rec('sem', {tous: 2, unite: 'sem', ech: '2026-12-20'}), rec('men', {})]), async p => {
    v(await E(p, () => finMoisPrevue(2026, 12).fin) === 120000, 'prévision : l\'annuelle récurrente est à part, pas celles aux 2 semaines et du mois');
    await E(p, async () => { for (const r of st.recs.flatMap(r => lignesRec(r, '2026-12'))) await ajouterRec(r); }); await p.waitForTimeout(150); v(await mois(p) === '120000,80000,40000', 'une fois ajoutées : même résultat'); });
  // payer par la fenêtre, puis modifier l'opération
  un([paie], docs([A1]), async p => {
    await aller(p, 'mois'); await p.click('#recBox [data-paye]'); await p.fill('#pM', '650'); await p.selectOption('#pCat', 'transport'); await p.selectOption('#pCpt', 'c1'); await p.click('#pOk'); await p.waitForTimeout(150);
    const lire = () => p.evaluate(() => [...B.operations.values()].map(r => r.donnees).find(x => x.prv)); let t = await lire(); v(t.prvM === 60000 && await mois(p) === '195000,5000,60000', '« Payée » garde le montant prévu');
    await p.click('#ops [data-id]:has-text("Immatriculation")'); await p.fill('#fNote', 'SAAQ'); await p.click('#feuille [type=submit]'); await p.waitForTimeout(150); t = await lire(); v(t.note === 'SAAQ' && t.prvM === 60000, 'modifier l\'opération le garde aussi'); });
  await Promise.all(cas.map(f => f()));
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
