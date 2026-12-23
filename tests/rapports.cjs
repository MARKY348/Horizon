// Rapports : catégories regroupées par état du budget (rouge, orange, vert, sans budget), à l'écran et dans le PDF. Usage : node tests/rapports.cjs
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
  const C = (id, nom, plafond, plus = {}) => ({id, nom, type: 'dep', plafond, ...plus});
  const cats = [C('epicerie', 'Épicerie', 80000), C('sante', 'Santé', 10000), C('loisirs', 'Loisirs', 10000), C('achats', 'Achats', 20000), C('abos', 'Abonnements', 10000), C('logement', 'Logement', 200000), C('autre', 'Autre', 0), C('voy', 'Voyage travail', 50000, {hors: true}), {id: 'salaire', nom: 'Salaire', type: 'rev', plafond: 0}];
  // Santé 184 %, Loisirs 100 % pile, Achats 80 % pile, Abonnements 79 %, Logement sans dépense
  const ops = [op('a', 'rev', 'salaire', 800000, '2026-12-01'), op('b', 'dep', 'epicerie', 21586, '2026-12-03'), op('c', 'dep', 'sante', 18364, '2026-12-05'), op('d', 'dep', 'loisirs', 10000, '2026-12-06'), op('e', 'dep', 'achats', 16000, '2026-12-07'), op('f', 'dep', 'abos', 7900, '2026-12-08'), op('g', 'dep', 'autre', 550406, '2026-12-09'), op('h', 'dep', 'voy', 90000, '2026-12-10')];
  const docs = {reglages: {cats}, comptes: {items: []}, recurrents: {items: []}};
  const groupes = p => p.$$eval('#rrApercu .rrG', l => l.map(g => [g.className.replace('rrG', '').trim(), ...[...g.querySelectorAll('.nm')].map(n => n.textContent)].join()).join('|'));
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(ops, docs, l); await aller(p, 'rapports');
    v(await groupes(p) === 'b-ko,Santé|b-mi,Loisirs,Achats|b-ok,Abonnements,Épicerie,Logement|,Autre', 'mois : chaque catégorie dans la bonne couleur, la plus avancée en premier');
    v(await p.$$eval('.rrEt b', l => l.map(x => x.textContent).join()) === '1,2,3', 'nombre de catégories par couleur');
    v(/738,50 \$ dépensé sur 3 300 \$/.test(await N(p, '#rrApercu .budtot')), 'budget total : sans « Autre » ni le hors budget');
    v(await E(p, () => { const t = new TextDecoder('latin1').decode(creerPDF(donneesRapport())); return /0\.77 0\.11 0\.07 rg[^\n]*\(184 %\)/.test(t) && /\(Sans budget\)/.test(t); }), 'PDF : pourcentage en rouge');
    v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
    await photo(p, l + '-mois');
    await p.click('#rrType [data-v=annee]'); await p.waitForTimeout(200);
    v(await groupes(p) === 'b-ok,Santé,Loisirs,Achats,Abonnements,Épicerie,Logement|,Autre' && /budget mensuel × 12/.test(await N(p, '#rrApercu')), 'année : comparé au budget des 12 mois');
    await p.emulateMedia({colorScheme: 'dark'}); await photo(p, l + '-annee-sombre'); await p.emulateMedia({colorScheme: 'light'});
    if (process.env.PHOTO && l > 400) for (const m of ['mois', 'annee']) { await p.click(`#rrType [data-v=${m}]`); fs.writeFileSync(`${process.env.PHOTO}-${m}.pdf`, Buffer.from(await E(p, () => [...creerPDF(donneesRapport())]))); }
  }
  // Aucun budget fixé
  const p = await ouvrir(ops, {...docs, reglages: {cats: cats.map(c => ({...c, plafond: 0}))}}); await aller(p, 'rapports');
  v(!await p.$('.rrEt') && !await p.$('#rrApercu .budtot') && /^,Autre/.test(await groupes(p)) && await E(p, () => creerPDF(donneesRapport()).length > 1000), 'sans aucun budget : liste simple');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
