// Catégories hors budget : réglage, totaux, écart reçu/dépensé, comptes inchangés. Usage : node tests/hors-budget.cjs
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
    await p.goto(url + '#accueil'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const aller = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); };
  const photo = (p, n) => process.env.PHOTO ? p.screenshot({path: `${process.env.PHOTO}-${n}.png`, fullPage: true}) : null;
  const op = (id, type, cat, montant, date, plus = {}) => ({id, donnees: {type, cat, montant, date, note: '', compte: 'c1', cpt: 1, cree: date, ...plus}});
  const cats = [{id: 'epicerie', nom: 'Épicerie', type: 'dep', plafond: 60000}, {id: 'voy', nom: 'Voyage travail', type: 'dep', plafond: 50000}, {id: 'salaire', nom: 'Salaire', type: 'rev', plafond: 0}, {id: 'rev-autre', nom: 'Autres revenus', type: 'rev', plafond: 0}, {id: 'epargne', nom: 'Épargne', type: 'epa', plafond: 0}];
  const ops = [op('a', 'rev', 'salaire', 300000, '2026-12-01'), op('b', 'dep', 'epicerie', 20000, '2026-12-03'), op('c', 'dep', 'voy', 80000, '2026-12-05', {note: 'Hôtel'}), op('d', 'rev', 'rev-autre', 120000, '2026-12-10', {note: 'Per diem'}), op('e', 'dep', 'voy', 30000, '2026-11-20')];
  const docs = {reglages: {cats}, comptes: {items: [{id: 'c1', nom: 'Chèque', type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 100000}]}]}, recurrents: {items: [{id: 'r1', type: 'dep', cat: 'voy', montant: 5000, jour: 28, debut: '2026-12', note: 'Forfait'}, {id: 'r2', type: 'dep', cat: 'epicerie', montant: 10000, jour: 28, debut: '2026-12', note: ''}]}};
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(ops, docs, l);
    const solde = () => E(p, () => soldeAu(st.cpts[0], auj()));
    const avant = await solde();
    v(await N(p, '#accDispo') === '3 200 $' && await N(p, '#cHors') === '', 'sans réglage : rien ne change');
    // Réglage : la dépense, puis le revenu proposé
    await aller(p, 'budgets');
    v(await p.isChecked('#ch-voy') && await p.isChecked('#ch-salaire') && !await p.$('#ch-epargne'), 'coché par défaut, pour les dépenses et les revenus');
    await p.click('label:has(#ch-voy)');
    v(await p.isDisabled('#cp-voy') && await p.isVisible('[data-addhors]'), 'décoché : budget mensuel désactivé et revenu hors budget proposé');
    await p.click('[data-addhors]'); v(!await p.$('[data-addhors]'), 'revenu per diem ajouté');
    await photo(p, l + '-reglages');
    await p.clock.runFor(1000); v(/"hors":true/.test(await p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('boussole-brouillons')).map(x => x[1]).join())), 'choix gardé dans les brouillons avant enregistrement');
    await p.click('#catSave'); await p.waitForTimeout(200);
    const e = await p.evaluate(() => B.documents.get('reglages').donnees.cats), per = e.find(c => c.nom === 'Revenu per diem');
    v(e.find(c => c.id === 'voy').hors === true && e.find(c => c.id === 'voy').plafond === 50000 && per?.hors && per.type === 'rev' && !('hors' in e.find(c => c.id === 'salaire')), 'enregistré, montant du budget conservé');
    await E(p, id => ecrireTx('d', {...st.tx.get('d'), cat: id}), per.id);
    // Accueil
    await aller(p, 'accueil');
    v(await N(p, '#accDispo') === '3 200 $' && await N(p, '#accHors') === '+ 400 $' && await N(p, '#accRev') === '3 000 $' && await N(p, '#accDep') === '200 $', 'disponible = salaire − épicerie + surplus de per diem');
    const h = await N(p, '#cHors');
    v(/Revenu per diem\+ 1 200 \$\+ 1 200 \$/.test(h) && /Voyage travail− 800 \$− 1 100 \$/.test(h) && /Écart\+ 400 \$\+ 100 \$/.test(h), 'écart : + 400 $ en décembre, + 100 $ en 2026');
    v(/3 050 \$/.test(await N(p, '#accPrev')), 'prévision : toutes les opérations prévues');
    v(!/Voyage travail/.test(await N(p, '#cBud')), 'budget du mois : sans la catégorie exclue');
    v(await solde() === avant, 'solde du compte inchangé');
    await photo(p, l + '-accueil');
    await aller(p, 'mois');
    v(await N(p, '#dispo') === '3 200 $' && await N(p, '#tHors') === '+ 400 $' && await N(p, '#tDep') === '200 $' && !/Voyage/.test(await N(p, '#parCat')) && /hors budget/.test(await N(p, '#ops')) && /Écart\+ 400 \$/.test(await N(p, '#mHors')), 'page Mois : totaux, opérations marquées et écart');
    await p.selectOption('#fc', 'voy'); v(/1 100 \$ de dépenses/.test(await N(p, '#res')), 'filtre sur la catégorie : total réel'); await p.selectOption('#fc', '');
    await photo(p, l + '-mois');
    await aller(p, 'annee');
    v(await N(p, '#aGarde') === '2 900 $' && await N(p, '#aEcart') === '+ 100 $' && /novembre0 \$300 \$− 300 \$/.test(await N(p, '#aHors')) && /Total1 200 \$1 100 \$\+ 100 \$/.test(await N(p, '#aHors')), 'page Année : écart mois par mois');
    await photo(p, l + '-annee');
    await aller(p, 'rapports'); const r = await N(p, '#rrApercu');
    v(/Disponible3 200 \$/.test(r) && /Hors budget \(l'écart est inclus/.test(r) && /Écart\+ 400 \$/.test(r) && await E(p, () => creerPDF(donneesRapport()).length > 1000), 'rapport et PDF');
    v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
    // Mois où le voyage a coûté plus que le per diem
    await aller(p, 'accueil'); await p.click('#accPrec'); await p.waitForTimeout(200);
    v(/^[-−] ?300 \$$/.test(await N(p, '#accDispo')), 'écart négatif : retiré du disponible de novembre');
    v(/payé 300 \$ de ta poche/.test(await N(p, '#cHors')), 'écart négatif : expliqué');
    // Retour en arrière
    await aller(p, 'budgets'); await p.click('label:has(#ch-voy)'); await p.click('label:has(#ch-' + per.id + ')'); await p.click('#catSave'); await p.waitForTimeout(200); await aller(p, 'accueil');
    v(await N(p, '#accDispo') === '3 200 $' && await N(p, '#cHors') === '' && await p.evaluate(() => [...B.operations.values()].filter(o => !o.supprime).length) === 5, 'recoché : chiffres de départ, aucune opération perdue');
    v(await E(p, () => catDe('voy').plafond) === 50000, 'budget mensuel retrouvé');
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
