// Emprunts : calculs, versements inscrits sans doublon, modification, suppression. Usage : node tests/emprunts.cjs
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
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    await p.goto(url + '#emprunts'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const remplir = async (p, o) => { for (const [k, x] of Object.entries(o)) { if (['efType', 'efF', 'efQuel', 'efCat', 'efInscr', 'efCpt'].includes(k)) await p.selectOption('#' + k, x); else if (k === 'efTot') await p.setChecked('#efTot', x); else await p.fill('#' + k, x); } await p.clock.runFor(400); await p.waitForTimeout(150); };
  const verse = p => p.evaluate(() => [...B.operations.values()].filter(o => o.donnees.emp && !o.supprime).map(o => o.donnees).sort((a, b) => a.date < b.date ? -1 : 1));
  const calc = (p, e) => E(p, e => { const s = resoudre(e), l = versements(e); return {...s, l}; }, {type: 'auto', freq: 'mois', debut: '2024-01-15', montant: null, paiement: null, nb: null, taux: null, ...e});
  const op = (id, date, montant, plus = {}) => ({id, donnees: {type: 'dep', cat: 'transport', montant, date, note: 'Paiement auto', cree: '2026-01-01', ...plus}});

  let p = await ouvrir([op('a', '2026-02-17', 35634), op('b', '2026-03-15', 9999)], {});
  // Calculs
  const c1 = await calc(p, {montant: 1800000, taux: 6.99, nb: 60}), som = c1.l.reduce((s, r) => s + r.cap, 0);
  v(c1.p === 35634 && som === 1800000 && c1.l.at(-1).sol === 0, 'versement calculé : 18 000 $ à 6,99 % sur 60 mois = 356,34 $');
  const c2 = await calc(p, {montant: 1800000, taux: 6.99, paiement: 35634});
  v(c2.n === 60 && c2.l.length === 60, 'nombre de versements calculé : 60');
  v(Math.abs((await calc(p, {paiement: 35634, taux: 6.99, nb: 60})).m - 1800000) < 100, 'montant emprunté calculé');
  v(Math.abs((await calc(p, {montant: 1800000, paiement: 35634, nb: 60})).taux - 6.99) < .01, 'taux calculé');
  const c0 = await calc(p, {montant: 100000, nb: 3}); v(c0.p === 33333 && c0.l.reduce((s, r) => s + r.pay, 0) === 100000, 'sans intérêt : le dernier versement complète le montant');
  v(/intérêts coûtent déjà/.test((await calc(p, {montant: 1000000, taux: 24, paiement: 10000})).err) && /moins que le montant/.test((await calc(p, {montant: 1000000, nb: 10, paiement: 5000})).err), 'chiffres impossibles refusés');
  v((await calc(p, {montant: 1800000, taux: 2, nb: 60, paiement: 35634})).ecart > 0, 'taux qui ne concorde pas : signalé');
  const h = await calc(p, {type: 'hypo', montant: 30000000, taux: 5, nb: 300}); v(h.p === 174481, 'hypothèque canadienne (300 000 $, 5 %, 25 ans) : ' + h.p / 100);
  v((await calc(p, {debut: '2026-01-31', montant: 100000, nb: 3})).l.map(r => r.date).join() === '2026-01-31,2026-02-28,2026-03-31', 'versement le 31 : fins de mois respectées');
  // Emprunt fini cette année, connu par sa dernière date
  await p.click('#emNouv'); await remplir(p, {efNom: 'Auto', efM: '18 000', efT: '6,99', efN: '60', efQuel: 'fin', efD: '2026-10-15'});
  v(/356,34 \$/.test(await N(p, '#efRes')) && /9 versements passés \(3 206,82 \$\)/.test(await N(p, '#efPlan')) && /1 est déjà inscrit/.test(await N(p, '#efPlan')), "aperçu : 9 versements à ajouter, 1 déjà inscrit à 2 jours près");
  if (process.env.PHOTO) await p.screenshot({path: process.env.PHOTO + '-form.png', fullPage: true});
  await p.click('#efOk'); await p.waitForTimeout(300);
  let l = await verse(p);
  v(l.length === 9 && l.every(o => o.date.startsWith('2026') && o.cat === 'transport') && !l.some(o => o.date === '2026-02-15'), "9 dépenses inscrites, seulement en 2026, sans doublon en février");
  v(/Terminé/.test(await N(p, '#emListe')) && /60 sur 60/.test(await N(p, '#emListe')) && await N(p, '#emAn') === '3 563,16 $', 'emprunt affiché comme terminé, 3 563,16 $ payés en 2026');
  // Modifier : les versements suivent, celui retouché à la main reste
  await E(p, () => { const o = [...B.operations.values()].find(o => o.donnees.empd === '2026-05-15'); return ecrireTx(o.id, {...o.donnees, montant: 50000}); });
  await p.click('[data-emod]'); await remplir(p, {efT: '8'}); await p.click('#efOk'); await p.waitForTimeout(300);
  l = await verse(p); const c8 = await calc(p, {montant: 1800000, taux: 8, nb: 60});
  v(l.filter(o => o.montant === c8.p).length === 8 && l.at(-1).montant < c8.p && l.filter(o => o.montant === 50000).length === 1 && new Set(l.map(o => o.empd)).size === 10, 'modifier le taux corrige les versements, sauf celui retouché à la main');
  await p.click('#tUndo'); await p.waitForTimeout(300); l = await verse(p);
  v(l.length === 9 && l.filter(o => o.montant === 35634).length === 7, 'annuler la modification remet les versements');
  // Modifier une opération dans la feuille garde le lien
  await E(p, () => ouvrir([...B.operations.values()].find(o => o.donnees.empd === '2026-06-15').id)); await p.fill('#fNote', 'Changé'); await E(p, () => document.getElementById('feuille').requestSubmit()); await p.waitForTimeout(200);
  v((await verse(p)).some(o => o.note === 'Changé' && o.empd === '2026-06-15'), "modifier un versement garde son lien avec l'emprunt");
  // Supprimer
  await E(p, () => { location.hash = 'emprunts'; }); await p.waitForTimeout(100);
  await p.click('[data-edel]'); await p.click('[data-esup="tout"]'); await p.waitForTimeout(300);
  v((await verse(p)).length === 0 && await E(p, () => !B.operations.get('a').supprime && !B.operations.get('b').supprime && B.documents.get('emprunts').donnees.items.length === 0), 'supprimer retire les versements ajoutés, jamais les dépenses saisies à la main');
  await p.click('#tUndo'); await p.waitForTimeout(300); v((await verse(p)).length === 9 && await E(p, () => st.emps.length) === 1, 'annuler la suppression');
  await p.click('[data-edel]'); await p.click('[data-esup="garder"]'); await p.waitForTimeout(300);
  v((await verse(p)).length === 9 && await E(p, () => st.emps.length) === 0, 'supprimer en gardant les versements');

  // Emprunt en cours : calendrier, à confirmer, remboursement anticipé, sauvegarde
  p = await ouvrir([op('r1', '2026-12-10', 20000, {rec: 'rx', cat: 'achats'})], {recurrents: {items: [{id: 'rx', type: 'dep', montant: 20000, cat: 'achats', note: 'Meubles', jour: 10, debut: '2026-11', ignores: []}]}}, 1200);
  await p.click('#emNouv'); await remplir(p, {efNom: 'Moto', efType: 'perso', efM: '5 000', efT: '9,5', efP: '150', efF: 'deux', efD: '2026-09-25'});
  await p.click('#efOk'); await p.waitForTimeout(300);
  l = await verse(p); v(l.map(o => o.date).join() === '2026-09-25,2026-10-09,2026-10-23,2026-11-06,2026-11-20,2026-12-04,2026-12-18', 'aux 2 semaines : 7 versements passés');
  await p.click('#emNouv'); await remplir(p, {efNom: 'Meubles', efType: 'achat', efP: '200', efN: '12', efD: '2026-11-10', efInscr: 'non'}); await p.click('#efOk'); await p.waitForTimeout(300);
  v((await verse(p)).length === 7, '« Non » n\'inscrit aucun versement passé');
  await E(p, () => { location.hash = 'calendrier'; }); await p.waitForTimeout(150); await p.click('#kSuiv'); await p.waitForTimeout(150);
  v(await E(p, () => prevusMois(2027, 1).map(x => x.note + x.date.slice(8)).join()) === 'Meubles10,Moto01,Moto15,Moto29', 'janvier : versements prévus, et pas en double avec une opération récurrente');
  await p.click('[data-j="2027-01-15"]'); v(/Versement prévu · Moto/.test(await N(p, '#kJour')), 'calendrier : versement prévu'); await p.click('[data-krec]'); await p.waitForTimeout(200);
  v((await verse(p)).some(o => o.date === '2027-01-15') && await E(p, () => prevusMois(2027, 1).filter(x => x.note === 'Moto').length) === 2, 'confirmer un versement l\'inscrit une seule fois');
  await p.clock.setSystemTime(new Date('2027-01-20T12:00:00-05:00')); await E(p, () => { location.hash = 'mois'; }); await p.waitForTimeout(150);
  await p.click('[data-skip^="emp|"]'); await p.waitForTimeout(200);
  v(await E(p, () => st.emps[0].ignores.length) === 1, '« Pas cette fois » passe un versement');
  await E(p, () => { location.hash = 'emprunts'; }); await p.waitForTimeout(150); await p.click('[data-emod]'); await remplir(p, {efTot: true, efFD: '2027-01-18', efFM: '4 100'}); await p.click('#efOk'); await p.waitForTimeout(300);
  l = await verse(p); v(l.some(o => o.date === '2027-01-18' && o.montant === 410000) && /Terminé/.test(await N(p, '#emListe')), 'remboursement complet : dernier paiement inscrit, emprunt terminé');
  const docs = await E(p, () => lireTout()); v(docs.emprunts.items.length === 2, 'la sauvegarde contient les emprunts');
  const dbl = await E(p, () => { imp = {rows: [['2027-01-16', 'PRET', '-150,00'], ['2027-01-17', 'PRET', '-150,00']], head: ['d', 'l', 'm'], map: {d: 0, l: 1, m: 2, deb: -1, cre: -1, l2: -1}}; construireImp(); return imp.items.map(x => x.dbl).join(); });
  v(dbl === 'true,false', 'relevé importé : un versement déjà inscrit est reconnu une seule fois');
  // Restauration dans un compte vide, puis échec de la base
  const q = await ouvrir([], {}); await E(q, d => ajouterTout({emps: d.emprunts.items}), docs); await q.waitForTimeout(200);
  v(await E(q, () => st.emps.length) === 2, 'restaurer une sauvegarde ramène les emprunts');
  await E(q, () => { window.REFUS = 1; }); await q.click('#emNouv'); await remplir(q, {efNom: 'X', efM: '100', efN: '2', efD: '2026-11-01'}); await q.click('#efOk'); await q.waitForTimeout(300);
  v(/Échec/.test(await q.textContent('#tMsg')) && await q.isVisible('#emForm') && await q.inputValue('#efNom') === 'X', 'base refusée : rien n\'est perdu, le formulaire reste rempli');
  await q.fill('#efNom', 'Prêt 1234567'); await q.click('#efOk'); v(/numéro/.test(await q.textContent('#efErr')), 'numéro de prêt refusé');
  for (const w of [360, 1200]) for (const vue of ['emprunts', 'accueil']) { await q.setViewportSize({width: w, height: 844}); await E(q, x => { location.hash = x; }, vue); await q.waitForTimeout(150); v(await E(q, () => document.documentElement.scrollWidth <= innerWidth), `rien ne déborde : ${vue} à ${w} px`); }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
