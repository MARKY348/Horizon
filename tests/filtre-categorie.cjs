// Page Mois : toucher une catégorie (liste ou graphique) n'affiche que ses opérations. Usage : node tests/filtre-categorie.cjs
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
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: process.env.PHOTO ? 2 : 1, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    await p.goto(url + '#accueil'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const aller = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); };
  const photo = (p, n) => process.env.PHOTO ? p.screenshot({path: `${process.env.PHOTO}-${n}.png`, fullPage: !process.env.VUE}) : null;
  const op = (id, type, cat, montant, date, plus = {}) => ({id, donnees: {type, cat, montant, date, note: '', compte: 'c1', cpt: 1, cree: date, ...plus}});
  const C = (id, nom, type = 'dep') => ({id, nom, type, plafond: 0});
  const cats = [{...C('achats', 'Achats'), plafond: 20000}, {...C('epicerie', 'Épicerie'), plafond: 60000}, C('resto', 'Restaurants et sorties'), C('loisirs', 'Loisirs'), C('transport', 'Transport'), C('sante', 'Santé'), C('abos', 'Abonnements'), {...C('cadeaux', 'Cadeaux'), plafond: 5000}, C('salaire', 'Salaire', 'rev')];
  const jour = i => String(1 + i % 20).padStart(2, '0');
  const ops = [op('a', 'dep', 'achats', 20000, '2026-12-03', {note: 'Magasin A'}), op('b', 'dep', 'achats', 16223, '2026-12-12', {note: 'Magasin B'}), op('c', 'dep', 'achats', 8881, '2026-11-12', {note: 'Magasin C'}), op('s', 'rev', 'salaire', 230946, '2026-12-18', {note: 'Paie'}), op('v', 'vir', 'virement', 50000, '2026-12-19', {vers: 'c2'}),
    ...['epicerie', 'resto', 'loisirs', 'transport', 'sante', 'abos'].flatMap((c, k) => Array.from({length: 5}, (_, i) => op(c + i, 'dep', c, 1500 + 700 * k + 90 * i, '2026-12-' + jour(i * 4 + k), {note: 'Marchand ' + c})))];
  const cpt = (id, nom) => ({id, nom, type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 500000}]});
  const docs = {reglages: {cats}, comptes: {items: [cpt('c1', 'Chèque'), cpt('c2', 'Conjoint')]}, recurrents: {items: []}};
  const ids = p => p.$$eval('#ops [data-id],#ops [data-sel]', l => l.map(x => x.dataset.id || x.dataset.sel).join());
  const sel = p => p.$$eval('#parCat .sel', l => l.map(x => x.dataset.cat + x.getAttribute('aria-pressed')).join());
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(ops, docs, l); await aller(p, 'mois'); const tout = await ids(p), total = await N(p, '#donut text');
    v(tout.split(',').length === 34 && await sel(p) === '' && !await p.isVisible('#fcActs'), 'au départ : tout le mois, rien de choisi');
    await p.click('#parCat [data-cat=achats]'); await p.waitForTimeout(250);
    v(await ids(p) === 'b,a' && await sel(p) === 'achatstrue', 'liste : seulement les opérations de la catégorie, pour ce mois');
    v(await N(p, '#opsT') === 'Achats · décembre' && /2 opérations en décembre 2026 · 362,23 \$/.test(await N(p, '#res')), 'titre et total de la catégorie');
    v(await p.$$eval('#donut circle.sel', x => x.length) === 1 && await p.$$eval('#donut circle.pale', x => x.length) === 6 && /362,23/.test(await N(p, '#donut text')) && /Achats/.test(await N(p, '#donut text:last-of-type')), 'graphique : la part ressort, son montant au centre');
    v(await p.evaluate(() => { const r = document.querySelector('#ops .op').getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; }), 'les opérations sont visibles à l\'écran');
    await photo(p, l + '-liste');
    await p.click('#mPrec'); await p.waitForTimeout(150); v(await ids(p) === 'c' && await N(p, '#opsT') === 'Achats · novembre', 'changer de mois garde la catégorie'); await p.click('#mSuiv'); await p.waitForTimeout(150);
    await p.click('#ops .op'); v(await p.evaluate(() => document.getElementById('voile').classList.contains('ouvert')), 'une opération filtrée s\'ouvre'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    if (l < 761) { await p.click('#fcRetour'); await p.waitForTimeout(200); v(await p.evaluate(() => { const r = document.getElementById('donut').getBoundingClientRect(); return r.top > 50 && r.bottom < innerHeight; }), 'téléphone : retour au graphique'); }
    else v(!await p.isVisible('#fcRetour'), 'ordinateur : pas de bouton de retour');
    await p.click('#parCat [data-cat=achats]'); await p.waitForTimeout(150); v(await ids(p) === tout && await sel(p) === '' && await N(p, '#donut text') === total, 'toucher de nouveau : tout revient');
    // Dernière catégorie, tout en bas
    await p.locator('#parCat .row').last().scrollIntoViewIfNeeded(); const bas = await p.locator('#parCat .row').last().getAttribute('data-cat'); await p.locator('#parCat .row').last().click(); await p.waitForTimeout(250);
    v((await sel(p)) === bas + 'true' && await p.evaluate(() => { const o = document.querySelector('#ops .op') || document.querySelector('#ops .vide'), r = o.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; }), 'catégorie du bas : ses opérations restent à l\'écran');
    await photo(p, l + '-bas');
    await p.click('#fcTout'); await p.waitForTimeout(150); v(await ids(p) === tout, '« Tout afficher »');
    // Graphique : on touche la bande elle-même
    await p.evaluate(() => scrollTo(0, 0)); await p.locator('#donut').scrollIntoViewIfNeeded();
    const pt = await p.evaluate(() => { const c = document.querySelector('#donut circle[data-cat=resto]'), L = c.getTotalLength(), q = c.getPointAtLength(-c.getAttribute('stroke-dashoffset') + parseFloat(c.getAttribute('stroke-dasharray')) / 2).matrixTransform(c.getScreenCTM()); return [q.x, q.y]; });
    await p.mouse.click(...pt); await p.waitForTimeout(250); v(await sel(p) === 'restotrue' && (await ids(p)).split(',').every(x => x.startsWith('resto')), 'toucher le graphique choisit la catégorie');
    await p.click('#fcTout');
    // Clavier, menu déroulant, recherche
    await p.focus('#parCat [data-cat=epicerie]'); await p.keyboard.press('Enter'); v(await sel(p) === 'epicerietrue' && await p.evaluate(() => document.activeElement.dataset.cat) === 'epicerie', 'clavier : Entrée choisit, le focus reste');
    v(await p.inputValue('#fc') === 'epicerie', 'le menu déroulant suit'); await p.selectOption('#fc', ''); v(await sel(p) === '' && await ids(p) === tout, 'le menu déroulant remet tout');
    await p.click('#parCat [data-cat=cadeaux]'); v(/Aucune opération/.test(await N(p, '#ops')), 'catégorie sans dépense : message clair'); await p.click('#fcTout');
    await p.click('#parCat [data-cat=achats]'); await p.click('#lotBtn'); await p.click('#lotTous'); v(await E(p, () => [...lot.sel].sort().join()) === 'a,b', 'modifier plusieurs : seulement la catégorie choisie'); await p.click('#lotFin');
    v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
