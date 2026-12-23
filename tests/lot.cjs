// Trier les opérations et en modifier plusieurs à la fois, avec annulation. Usage : node tests/lot.cjs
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
  const C = (id, nom, type = 'dep') => ({id, nom, type, plafond: 0});
  const cats = [C('autre', 'Autre'), C('epicerie', 'Épicerie'), C('achats', 'Achats'), C('salaire', 'Salaire', 'rev'), C('rev-autre', 'Autres revenus', 'rev')];
  const ops = [op('a', 'dep', 'autre', 10000, '2026-12-03', {note: 'COSTCO #123 LAVAL', tags: ['x'], articles: [{n: 'Pain', m: 500, c: 'autre'}]}), op('b', 'dep', 'autre', 25000, '2026-03-04', {note: 'Costco #456', emp: 'e1', empd: '2026-03-04'}), op('c', 'dep', 'autre', 90000, '2026-12-05', {note: 'Garage Roy'}), op('d', 'rev', 'rev-autre', 5000, '2026-12-06', {note: 'Costco remise'}), op('e', 'dep', 'epicerie', 3000, '2026-12-07', {note: 'IGA'}), op('f', 'vir', 'virement', 4000, '2026-12-08', {vers: 'c2'})];
  const cpt = (id, nom) => ({id, nom, type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 500000}]});
  const docs = {reglages: {cats}, comptes: {items: [cpt('c1', 'Chèque'), cpt('c2', 'Conjoint')]}, recurrents: {items: []}};
  const base = p => p.evaluate(() => JSON.stringify([...B.operations.values()].map(o => [o.id, o.donnees, !!o.supprime]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([i, d, s]) => [i, Object.fromEntries(Object.entries(d).sort()), s])));
  const O = (p, id) => p.evaluate(i => B.operations.get(i).donnees, id);
  const ids = p => p.$$eval('#ops [data-id],#ops [data-sel]', l => l.map(x => x.dataset.id || x.dataset.sel).join(''));
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(ops, docs, l), depart = await base(p); await aller(p, 'mois');
    v(await ids(p) === 'fedca', 'par défaut : le mois, plus récentes en premier');
    await p.selectOption('#fPer', 'an'); v(await ids(p) === 'fedcab' && /2026/.test(await N(p, '#opsT')), 'toute l\'année');
    await p.selectOption('#fTri', 'haut'); v(await ids(p) === 'cbadfe', 'tri par montant');
    await p.selectOption('#fTri', 'anc'); v(await ids(p) === 'bacdef', 'plus anciennes');
    await p.click('#ops .op'); v(await p.evaluate(() => document.getElementById('voile').classList.contains('ouvert')), 'toucher une opération l\'ouvre toujours'); await p.keyboard.press('Escape');
    await p.selectOption('#fPer', 'mois');
    // Depuis le rapport annuel
    await aller(p, 'rapports'); await p.click('#rrType [data-v=annee]'); await p.waitForTimeout(100); await p.click('[data-rrclas=autre]'); await p.waitForTimeout(400);
    v(await ids(p) === 'cab' && await p.isVisible('#lotBar') && !await p.isVisible('#fab') && await p.isDisabled('#lotGo'), 'du rapport : « Autre » de l\'année, par marchand');
    v(await p.evaluate(() => { const r = document.getElementById('opsT').getBoundingClientRect(); return r.top >= 61 && r.top < innerHeight; }), 'la liste est visible à l\'arrivée');
    await p.click('#ops h3:has-text("Costco") input'); v(/2 sélectionnées · 350 \$/.test((await N(p, '#lotNb')).replace(' sélect', ' sélect')), 'cocher un marchand coche ses opérations');
    await p.selectOption('#lotVal', 'epicerie'); v(await p.textContent('#lotGo') === 'Modifier 2 opérations', 'le bouton dit combien');
    await photo(p, l + '-lot');
    v(await base(p) === depart, 'rien n\'est écrit avant d\'appuyer');
    await p.click('#lotGo'); await p.waitForTimeout(300);
    let a = await O(p, 'a'), bb = await O(p, 'b');
    v(a.cat === 'epicerie' && a.note === 'COSTCO #123 LAVAL' && a.tags[0] === 'x' && a.articles.length === 1 && a.montant === 10000 && bb.cat === 'epicerie' && bb.emp === 'e1' && (await O(p, 'c')).cat === 'autre', 'catégorie changée, tout le reste conservé');
    v(await ids(p) === 'c' && /2 opérations : Épicerie/.test(await N(p, '#lotFait')), 'elles quittent « Autre », annulation proposée');
    v(await E(p, () => categorieApprise('COSTCO #9', 'dep')) === 'epicerie', 'les prochains imports suivent le nouveau classement');
    await photo(p, l + '-fait');
    // Une correction faite entre-temps n'est pas écrasée par l'annulation
    await E(p, () => ecrireTx('a', {...st.tx.get('a'), note: 'corrigé'})); await p.click('#lotDefaire'); await p.waitForTimeout(300);
    a = await O(p, 'a'); v(a.cat === 'autre' && a.note === 'corrigé', 'annuler remet la catégorie sans perdre une correction');
    await E(p, () => ecrireTx('a', {...st.tx.get('a'), note: 'COSTCO #123 LAVAL'})); v(await base(p) === depart, 'annuler : données identiques au départ');
    // Types mêlés
    await p.selectOption('#fc', ''); await p.selectOption('#fPer', 'an'); await p.click('#lotTous'); await p.selectOption('#lotVal', 'achats');
    v(await p.textContent('#lotGo') === 'Modifier 4 opérations' && /2 ne changeront pas/.test(await N(p, '#lotNote')), 'un revenu ou un virement ne reçoit pas une catégorie de dépense');
    // Compte
    await p.selectOption('#lotChamp', 'compte'); await p.selectOption('#lotVal', 'c2'); v(await p.textContent('#lotGo') === 'Modifier 5 opérations', 'compte : sans les virements');
    await p.click('#lotGo'); await p.waitForTimeout(300); v((await O(p, 'c')).compte === 'c2' && (await O(p, 'f')).compte === 'c1', 'compte changé'); await p.click('#lotDefaire'); await p.waitForTimeout(300); v(await base(p) === depart, 'compte : annulé');
    // Étiquette
    await p.selectOption('#lotChamp', 'tag'); if (!await p.isChecked('#lotTous')) await p.click('#lotTous'); await p.fill('#lotTag', 'Voyage'); await p.click('#lotGo'); await p.waitForTimeout(300);
    v((await O(p, 'a')).tags.join() === 'x,voyage' && (await O(p, 'e')).tags.join() === 'voyage', 'étiquette ajoutée aux autres'); await p.click('#lotDefaire'); await p.waitForTimeout(300); v(await base(p) === depart, 'étiquette : annulée');
    // Une opération cachée par un filtre n'est plus sélectionnée
    if (!await p.isChecked('#lotTous')) await p.click('#lotTous'); await p.fill('#q', 'iga'); v(await E(p, () => [...lot.sel].join()) === 'e', 'seules les opérations affichées restent sélectionnées');
    // Panne de la base
    await p.fill('#q', ''); await p.selectOption('#fPer', 'an'); await p.click('#lotTous'); await p.selectOption('#lotChamp', 'cat'); await p.selectOption('#lotVal', 'achats'); await p.evaluate(() => { window.REFUS = true; }); await p.click('#lotGo'); await p.waitForTimeout(300);
    v(/0 sur 4 modifiées/.test(await N(p, '#lotFait')) && await base(p) === depart && await ids(p) === (await ids(p)) && await E(p, () => lot.sel.size) > 0, 'panne : rien de perdu, sélection gardée pour réessayer');
    await p.evaluate(() => { window.REFUS = false; }); await p.click('#lotGo'); await p.waitForTimeout(300); v((await O(p, 'c')).cat === 'achats', 'réessayer fonctionne');
    v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
    await p.click('#lotFin'); v(await p.isVisible('#lotBtn') && !await p.isVisible('#lotBar') && await p.isVisible('#fab'), 'Terminer revient à la liste normale');
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
