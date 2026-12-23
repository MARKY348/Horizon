// Virement vers un emprunt : compté une fois, solde, remplacement, lot, import. Usage : node tests/virement-emprunt.cjs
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
    const p = await (await b.newContext({viewport: {width: l, height: 844}, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    await p.goto(url + '#emprunts'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const remplir = async (p, o) => { for (const [k, x] of Object.entries(o)) { if (['efType', 'efF', 'efQuel', 'efCat', 'efInscr', 'efCpt'].includes(k)) await p.selectOption('#' + k, x); else if (k === 'efTot') await p.setChecked('#efTot', x); else await p.fill('#' + k, x); } await p.clock.runFor(400); await p.waitForTimeout(150); };
  const verse = p => p.evaluate(() => [...B.operations.values()].filter(o => o.donnees.emp && !o.supprime).map(o => o.donnees).sort((a, b) => a.date < b.date ? -1 : 1));
  const op = (id, date, montant, plus = {}) => ({id, donnees: {type: 'dep', cat: 'transport', montant, date, note: 'Paiement auto', cree: '2026-01-01', ...plus}});

  const emp = (id, plus) => ({id, nom: 'Auto', type: 'auto', montant: 1200000, taux: 0, paiement: null, nb: 24, freq: 'mois', debut: '2026-01-15', jour: 15, cat: 'transport', compte: '', quoi: '2026-01-01', inscr: '2026-01-01', ignores: [], fin: null, ...plus});
  const cpt = (id, nom) => ({id, nom, type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 1000000}]});
  const auto = (id, e, m, plus) => op(id, `2026-${m}-15`, 50000, {emp: e, empd: `2026-${m}-15`, source: 'emprunt', note: 'Auto', ...plus});
  const mois = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'];
  const docs = {comptes: {items: [cpt('k1', 'Chèque'), cpt('k2', 'Épargne')]}, emprunts: {items: [emp('empx')]}};
  const vir = (id, date, montant, plus) => ({id, donnees: {type: 'vir', cat: 'virement', montant, date, note: 'VIR AUTO', compte: 'k1', vers: 'k2', cpt: 1, cree: date, ...plus}});
  const O = (p, id) => p.evaluate(i => { const o = B.operations.get(i); return o && !o.supprime ? o.donnees : null; }, id);
  const base = p => p.evaluate(() => JSON.stringify([...B.operations.values()].filter(o => !o.supprime).map(o => [o.id, Object.entries(o.donnees).sort()]).sort()));
  const etat = p => E(p, () => { const x = infoEmp(st.emps[0]); return {sol: x.sol, nb: x.nb, plus: x.nbPlus, att: x.att, fini: x.fini, n: x.nbTot, dep: totaux(txPeriode(2026)).dep, k1: soldeAu(cptDe('k1'), auj()), k2: soldeAu(cptDe('k2'), auj())}; });
  const toucher = (p, s) => p.evaluate(x => document.querySelector(x).click(), s);

  // Nouveau virement : décembre à payer
  let p = await ouvrir(mois.map(m => auto('x' + m, 'empx', m)), docs); let a = await etat(p), z;
  v(a.sol === 650000 && a.nb === 11 && a.att === 1, 'versement de décembre à confirmer : le solde ne baisse pas encore');
  await p.click('[data-evir]'); await p.waitForTimeout(100);
  v(await p.locator('#fVers optgroup').last().getAttribute('label') === 'Emprunts' && await p.inputValue('#fVers') === 'empx' && !await p.isVisible('#fRecL'), '« Faire un virement » : emprunt déjà choisi, dans son groupe');
  await p.evaluate(() => { const m = document.getElementById('montant'); m.value = '500'; m.dispatchEvent(new Event('input')); }); await p.selectOption('#fCpt', 'k1'); await p.fill('#fDate', '2026-12-17');
  v(/versement du 15 décembre 2026, une seule fois/.test(await N(p, '#fEmpCap')), 'la feuille dit quel versement est payé');
  if (process.env.PHOTO) await p.screenshot({path: process.env.PHOTO + '-virement.png'});
  await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(300); z = await etat(p);
  v(z.sol === 600000 && z.nb === 12 && z.att === 0 && z.dep === a.dep + 50000 && z.k1 === a.k1 - 50000 && z.k2 === a.k2, 'solde −500 $, compte −500 $, dépenses +500 $ une seule fois');
  v(await E(p, () => prevusMois(2026, 12).length + lignesEmp(2026, 12).length) === 0, 'plus rien à confirmer en décembre');
  await p.click('#tUndo'); await p.waitForTimeout(300); v(JSON.stringify(await etat(p)) === JSON.stringify(a), 'annuler remet tout');
  // Paiement en plus : va au capital et devance la fin
  await p.click('[data-evir]'); await p.evaluate(() => { document.getElementById('montant').value = '1000'; }); await p.fill('#fDate', '2026-11-20'); await p.waitForTimeout(100);
  v(/Paiement en plus/.test(await N(p, '#fEmpCap')), 'paiement en plus reconnu, pas confondu avec novembre déjà payé');
  await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(300); z = await etat(p);
  v(z.sol === 550000 && z.plus === 1 && z.n === 22, '1 000 $ en plus : solde 5 500 $ et deux versements de moins');
  // Ouvrir le versement, le ramener en simple dépense
  const nid = await p.evaluate(() => [...B.operations.values()].find(o => o.donnees.montant === 100000).id);
  await E(p, i => ouvrir(i), nid); v(await p.getAttribute('#fVirB', 'aria-pressed') === 'true' && await p.inputValue('#fVers') === 'empx', "rouvrir un versement montre l'emprunt");
  await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(200); v((await etat(p)).sol === 550000, 'enregistrer sans rien changer ne change rien');
  await E(p, i => ouvrir(i), nid); await toucher(p, '#fType [data-t=dep]'); await toucher(p, '#fCats button'); await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(200);
  v(!(await O(p, nid)).emp && (await etat(p)).sol === 650000, "repasser en dépense la détache de l'emprunt");

  // Virement déjà inscrit entre deux comptes : remplace celui de Horizon
  p = await ouvrir([...mois, '12'].map(m => auto('x' + m, 'empx', m)).concat(vir('v1', '2026-10-17', 50000), vir('v2', '2026-09-14', 50100), vir('v3', '2026-08-15', 9000)), docs, 1200);
  a = await etat(p); const depart = await base(p);
  await E(p, () => ouvrir('v1')); await p.selectOption('#fVers', 'empx'); v(/remplace celui que Horizon/.test(await N(p, '#fEmpCap')), 'remplacement annoncé');
  await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(300); z = await etat(p);
  v(!await O(p, 'x10') && (await O(p, 'v1')).empd === '2026-10-15' && !(await O(p, 'v1')).vers && z.dep === a.dep && z.sol === a.sol && z.k2 === a.k2 - 50000, "virement relié : versement de Horizon remplacé, dépenses et solde de l'emprunt inchangés");
  await p.click('#tUndo'); await p.waitForTimeout(300); v(await base(p) === depart, 'annuler : données identiques au départ');
  // En lot
  await p.evaluate(() => { location.hash = 'mois'; }); await p.waitForTimeout(200); await p.selectOption('#fPer', 'an'); await p.fill('#q', 'vir auto'); await p.click('#lotBtn'); await p.click('#lotTous'); await p.selectOption('#lotChamp', 'emp'); await p.selectOption('#lotVal', 'empx');
  v(await p.textContent('#lotGo') === 'Modifier 3 opérations', 'lot : trois virements à relier'); if (process.env.PHOTO) await p.screenshot({path: process.env.PHOTO + '-lot.png'});
  await p.click('#lotGo'); await p.waitForTimeout(400); z = await etat(p);
  v(!await O(p, 'x10') && !await O(p, 'x09') && await O(p, 'x08') && z.dep === a.dep + 100 + 9000 && z.plus === 1 && z.sol === a.sol - 9100, 'lot : deux remplacés, un paiement en plus');
  await p.click('#lotDefaire'); await p.waitForTimeout(400); v(await base(p) === depart, 'lot annulé : données identiques au départ');
  await p.evaluate(() => { window.REFUS = 1; }); await p.click('#lotTous'); if (!await p.isChecked('#lotTous')) await p.click('#lotTous'); await p.selectOption('#lotVal', 'empx'); await p.click('#lotGo'); await p.waitForTimeout(300); await p.evaluate(() => { window.REFUS = 0; });
  v(await base(p) === depart, 'panne : aucun versement retiré');
  // Modifier l'emprunt garde les paiements réels et ne les double pas
  await p.click('#lotFin'); await E(p, () => ouvrir('v1')); await p.selectOption('#fVers', 'empx'); await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = 'emprunts'; }); await p.waitForTimeout(150); await p.click('[data-emod]'); await remplir(p, {efD: '2026-01-10'}); await p.click('#efOk'); await p.waitForTimeout(400);
  const l = await verse(p); v(l.length === 12 && new Set(l.map(o => o.empd)).size === 12 && (await O(p, 'v1')).empd === '2026-10-10' && (await O(p, 'v1')).date === '2026-10-17', 'changer la date de l\'emprunt : 12 versements, le vrai virement reste');

  // Emprunt terminé cette année, dépense déjà saisie, import
  p = await ouvrir(['01', '02', '03'].map(m => auto('x' + m, 'empx', m)).concat(vir('v1', '2026-03-13', 50000), op('d1', '2026-02-20', 50000, {note: 'Payé auto'})), {...docs, emprunts: {items: [emp('empx', {montant: 150000, nb: 3})]}});
  v((await etat(p)).fini, 'emprunt terminé'); await E(p, () => ouvrir('v1')); v(/terminé/.test(await N(p, '#fVers')), 'un emprunt terminé reste offert');
  await p.selectOption('#fVers', 'empx'); await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(300);
  z = await etat(p); v(z.fini && z.sol === 0 && z.nb === 3 && !await O(p, 'x03'), 'virement relié à un emprunt terminé, toujours terminé');
  await E(p, () => { ouvrir(null, {type: 'vir', montant: '500', cat: null, date: '2026-02-21', note: '', compte: 'k1', vers: 'empx', tags: ''}); }); v(/déjà inscrite le 20 février/.test(await N(p, '#fEmpCap')), 'dépense semblable déjà inscrite : avertissement'); await p.keyboard.press('Escape');
  await E(p, () => { imp = {rows: [['2026-12-01', 'VIR X', '-80,00'], ['2026-12-02', 'IGA', '-20,00']], head: ['d', 'l', 'm'], map: {d: 0, l: 1, m: 2, deb: -1, cre: -1, l2: -1}}; document.getElementById('impInv').checked = false; location.hash = 'categories'; sousPage = 'import'; document.getElementById('impBox').hidden = false; rendreImp(); }); await p.waitForTimeout(200);
  await p.evaluate(() => { const s = document.querySelector('#impTab [data-c="0"]'); s.value = 'empx'; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('impGo').click(); }); await p.waitForTimeout(400);
  const im = await p.evaluate(() => [...B.operations.values()].map(o => o.donnees).filter(o => o.source === 'import')); v(im.length === 2 && im.find(o => o.montant === 8000).emp === 'empx' && !im.find(o => o.montant === 2000).emp, 'import : une ligne reliée à l\'emprunt');
  // Sans compte ; emprunt supprimé
  p = await ouvrir([], {emprunts: {items: [emp('empx')]}}); await p.click('[data-evir]'); await p.waitForTimeout(100);
  v(await p.isVisible('#fVers') && !await p.isVisible('#fCpt'), 'sans compte : le virement vers un emprunt reste possible');
  await p.evaluate(() => { document.getElementById('montant').value = '500'; document.getElementById('feuille').requestSubmit(); }); await p.waitForTimeout(300); v((await verse(p)).length === 1, 'versement sans compte inscrit');
  await p.evaluate(() => { location.hash = 'emprunts'; }); await p.click('[data-edel]'); await p.click('[data-esup="tout"]'); await p.waitForTimeout(300); v((await verse(p)).length === 1, "supprimer l'emprunt garde les vrais virements");
  for (const vue of ['mois', 'calendrier', 'accueil']) { await p.evaluate(x => { location.hash = x; }, vue); await p.waitForTimeout(150); }
  v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
