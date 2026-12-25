// Objectifs liés à un compte : répartir ce qui entre, ce qui sort et ce qui est déjà là. Usage : node tests/objectifs-lies.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const PAGE = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
// Fausse base qui garde vraiment les opérations et les documents (window.B)
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace('from:()=>chaine()', 'from:t=>table(t)')
  .replace('const E=', `window.B={operations:new Map(),documents:new Map()};for(const o of window.OPS||[])B.operations.set(o.id,{...o,supprime:false});for(const [k,d] of Object.entries(window.DOCS||{}))B.documents.set(k,{cle:k,donnees:d});
const table=t=>{const T=B[t];if(!T)return chaine();const cle=r=>t==='documents'?r.cle:r.id;let id=null,maj=null;const q={select:()=>q,order:()=>q,range:()=>q,eq:(c,v)=>{if(c==='id')id=v;return q},update:o=>{maj=o;return q},upsert:async r=>{r=JSON.parse(JSON.stringify(r));T.set(cle(r),r);return {error:null}},then:ok=>{if(maj&&T.has(id))Object.assign(T.get(id),maj);return ok({data:[...T.values()],error:null})}};return q};
const E=`);
let rates = 0;
const v = (ok, t, d) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t + (ok || d === undefined ? '' : ' : ' + JSON.stringify(d))); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const cpt = (id, nom, type, montant) => ({id, nom, type, genre: 'actif', ajust: [{date: '2026-12-01', ts: '', montant}]});
  const items = [cpt('a', 'Chèque', 'cheque', 500000), cpt('e', 'Épargne RBC', 'epargne', 100000), cpt('z', 'CELI', 'celi', 0)];
  const obj = (id, nom, cible, plus = {}) => ({id, nom, cible, date: '', depart: 0, ...plus});
  const objs = [obj('o1', 'Voyage', 200000, {depart: 30000}), obj('o2', 'Urgence', 500000), obj('o3', 'Auto', 300000)];
  // o0 : épargne d'avant la 1.30.0, un seul objectif et aucun compte
  const ops = [{id: 'o0', donnees: {type: 'epa', cat: 'epargne', montant: 10000, date: '2026-12-02', note: '', cree: '2026-12-02', obj: 'o1'}}];
  const recs = [{id: 'r1', type: 'vir', cat: 'virement', montant: 20000, note: 'Auto', jour: 5, debut: '2026-12', ignores: [], compte: 'a', vers: 'z'}];
  const ouvrir = async l => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: process.env.PHOTO ? 2 : 1, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-25T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([d, o]) => { window.DOCS = d; window.OPS = o; localStorage['boussole-theme'] = JSON.stringify({mode: 'dark', acc: 'rose', fond: 'lavande'}); localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [{comptes: {items}, objectifs: {items: objs}, recurrents: {items: recs}}, ops]);
    await p.goto(url + '#epargne'); await p.waitForTimeout(600); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s+/g, ' ')), pause = p => p.waitForTimeout(200);
  const aller = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await pause(p); };
  const carte = async (p, i) => { await aller(p, 'epargne'); return N(p, `.obj:nth-of-type(${i})`); };
  const tx = p => p.evaluate(() => [...B.operations.values()].filter(o => !o.supprime).map(o => ({id: o.id, ...o.donnees})).sort((a, b) => a.cree < b.cree ? 1 : -1));
  const docObjs = p => p.evaluate(() => B.documents.get('objectifs').donnees.items);
  const large = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#feuille').scrollWidth <= document.querySelector('#feuille').clientWidth + 1);
  const photo = (p, n, s) => process.env.PHOTO && (s ? p.locator(s).screenshot({path: `${process.env.PHOTO}-${n}.png`}) : p.screenshot({path: `${process.env.PHOTO}-${n}.png`, style: '#toast,.fab,#fabAI,#fabRecu{visibility:hidden}'}));
  const saisir = async (p, type, montant, de, vers) => { await p.click('#fab'); await p.click(`#fType [data-t=${type}]`); if (de != null) await p.selectOption('#fCpt', de); if (vers) await p.selectOption('#fVers', vers); await p.fill('#montant', montant); await pause(p); };
  const ok = async p => { await p.click('#feuille [type=submit]'); await pause(p); };
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(l);
    v(/400 \$ sur 2 000/.test(await carte(p, 1)), 'épargne d\'avant la 1.30.0 toujours comptée', await carte(p, 1));
    v(/Choisis le compte lié/.test(await N(p, '#objAide')), 'explication tant que rien n\'est lié');
    // lier : l'argent déjà là reste à répartir
    await p.selectOption('[data-olie=o1]', 'e'); await pause(p);
    v(/Solde 1 000 \$ · 400 \$ dans tes objectifs.*600 \$ à répartir/.test(await N(p, '#objCptes')), 'solde du compte et part à répartir', await N(p, '#objCptes'));
    // un seul objectif lié : tout y va d'office
    await saisir(p, 'vir', '50', 'a', 'e');
    v(await p.inputValue('[data-rk="+o1"]') === '50', 'un seul objectif : montant complet proposé'); await p.fill('#montant', '60'); v(await p.inputValue('[data-rk="+o1"]') === '60', 'le montant proposé suit'); await ok(p);
    v(/460 \$ sur/.test(await carte(p, 1)) && JSON.stringify((await tx(p))[0].objs) === '[{"o":"o1","m":6000}]', 'le virement fait avancer l\'objectif', (await tx(p))[0]);
    await p.selectOption('[data-olie=o2]', 'e'); await pause(p);
    // 500 $ répartis entre deux objectifs
    await saisir(p, 'vir', '500', 'a', 'e');
    v(await p.locator('#fRep .repl').count() === 2 && /Reste à répartir : 500/.test(await N(p, '#fRep')), 'deux objectifs liés : c\'est à la personne de choisir', await N(p, '#fRep'));
    await p.fill('[data-rk="+o1"]', '600'); await ok(p); v(/dépasse le montant de 100/.test(await N(p, '#err')), 'trop réparti : refusé', await N(p, '#err'));
    await p.fill('[data-rk="+o1"]', 'abc'); await ok(p); v(/Vérifie les montants/.test(await N(p, '#err')), 'montant illisible : refusé');
    await p.fill('[data-rk="+o1"]', '300'); await p.click('[data-rt="+o2"]'); v(await p.inputValue('[data-rk="+o2"]') === '200' && /Tout est réparti/.test(await N(p, '#fRep')), '« Le reste » complète');
    v(await large(p), 'saisie sans débordement'); await p.locator('#fRep').scrollIntoViewIfNeeded(); await photo(p, 'saisie-' + l); await ok(p);
    v(/760 \$ sur/.test(await carte(p, 1)) && /200 \$ sur/.test(await carte(p, 2)), '300 $ et 200 $ placés');
    v(/Solde 1 560 \$ · 960 \$ dans tes objectifs.*600 \$/.test(await N(p, '#objCptes')), 'reste à répartir inchangé', await N(p, '#objCptes'));
    // modifier, parts égales
    await aller(p, 'mois'); const t500 = (await tx(p)).find(t => t.montant === 50000).id; v(/Voyage \+ Urgence/.test(await N(p, `.op[data-id="${t500}"]`)), 'objectifs visibles dans la liste');
    await p.click(`.op[data-id="${t500}"]`); v(await p.inputValue('[data-rk="+o1"]') === '300' && await p.inputValue('[data-rk="+o2"]') === '200', 'répartition reprise à la modification');
    await p.fill('#montant', '100,01'); await p.click('[data-req]'); await ok(p); v(JSON.stringify((await tx(p)).find(t => t.id === t500).objs) === '[{"o":"o1","m":5001},{"o":"o2","m":5000}]', 'parts égales au cent près', (await tx(p)).find(t => t.id === t500));
    // changer de destination vide la répartition
    await p.click(`.op[data-id="${t500}"]`); await p.selectOption('#fVers', 'z'); await pause(p); v(!await p.isVisible('#fRep'), 'autre compte sans objectif : rien à répartir'); await p.selectOption('#fVers', 'e'); await p.fill('[data-rk="+o1"]', '100,01'); await ok(p);
    // retrait
    await saisir(p, 'vir', '40', 'e', 'a'); v(/Retirer de quel objectif/.test(await N(p, '#fRep')), 'retrait : la question s\'inverse'); await p.click('[data-rt="-o1"]'); await ok(p);
    v(/520,01 \$ sur/.test(await carte(p, 1)), 'le retrait fait baisser l\'objectif', await carte(p, 1));
    await saisir(p, 'dep', '10', 'a'); v(!await p.isVisible('#fRep'), 'dépense du compte chèque : aucune question'); await p.click('#fAnnul');
    // dépense fractionnée payée avec le compte épargne
    await saisir(p, 'dep', '30', 'e'); await p.click('#fSplitB'); await p.fill('[data-sm="0"]', '10'); await p.fill('[data-sm="1"]', '20'); const cs = await p.$$eval('[data-si="0"] option', o => o.map(x => x.value)); await p.selectOption('[data-si="0"]', cs[1]); await p.selectOption('[data-si="1"]', cs[2]); await p.fill('[data-rk="-o1"]', '20,01'); await ok(p);
    v(/500 \$ sur/.test(await carte(p, 1)), 'dépense fractionnée comptée une seule fois', await carte(p, 1));
    // argent déjà là
    await aller(p, 'epargne'); const avant = await N(p, '#objCptes'); if (process.env.PHOTO) await p.locator('#objCptes').evaluate(x => scrollTo(0, x.getBoundingClientRect().top + scrollY - 130)); await photo(p, 'page-' + l); await p.click('[data-orep=e]'); await p.fill('#orRep [data-rk="+o2"]', '100'); await p.click('#orOk'); await pause(p);
    v((await docObjs(p)).find(o => o.id === 'o2').depart === 10000 && !await p.isVisible('#orForm'), 'argent déjà dans le compte placé dans un objectif'); await p.click('#tUndo'); await pause(p); v(await N(p, '#objCptes') === avant, 'Annuler remet comme avant', await N(p, '#objCptes'));
    v(await large(p), 'page Épargne sans débordement');
    // objectifs plus gros que le solde
    await aller(p, 'comptes'); await p.click('[data-cpt=e]'); await pause(p); v(/Objectifs liés.*Voyage.*500 \$ sur 2 000/.test(await N(p, '#cDetail')), 'objectifs visibles dans le compte');
    await p.click('[data-ca=ajust]'); await p.fill('#caVal', '450'); await p.click('[data-ca=ajustOk]'); await pause(p); await aller(p, 'epargne');
    v(/dépassent le solde de 50 \$/.test(await N(p, '#objCptes')), 'objectifs plus gros que le solde : signalé', await N(p, '#objCptes')); await p.click('[data-orep=e]'); await p.click('#orRep [data-rt="-o1"]'); await p.click('#orOk'); await pause(p); v(/Tout est réparti/.test(await N(p, '#objCptes')) && /450 \$ sur/.test(await carte(p, 1)), 'corrigé');
    // récurrente : objectif seul d'office, puis choix gardé
    await p.selectOption('[data-olie=o3]', 'z'); await pause(p); await aller(p, 'accueil'); await aller(p, 'mois'); await p.click('[data-ok=r1]'); await pause(p); v(/200 \$ sur 3 000/.test(await carte(p, 3)), 'récurrente vers un compte lié à un seul objectif', await carte(p, 3));
    await aller(p, 'recurrentes'); await p.click('[data-rmod=r1]'); await pause(p); v(await p.inputValue('#rcRep [data-rk="+o3"]') === '200', 'répartition dans la récurrente'); await p.fill('#rcRep [data-rk="+o3"]', '150'); v(await large(p), 'récurrente sans débordement'); await p.click('#rcOk'); await pause(p);
    v(JSON.stringify(await p.evaluate(() => B.documents.get('recurrents').donnees.items[0].objs)) === '[{"o":"o3","m":15000}]', 'choix gardé dans la récurrente');
    // épargne sans compte précisé : elle suit le compte de l'objectif
    await aller(p, 'epargne'); await saisir(p, 'epa', '25', 'a'); v(await p.locator('#fRep .repl').count() === 3, 'épargne sans destination : tous les objectifs'); await p.fill('#fRep [data-rk="+o3"]', '25'); v(/L'argent ira dans « CELI »/.test(await N(p, '#fRep')), 'compte de l\'objectif annoncé'); const c0 = await p.locator('#fCats button').first(); if (await c0.getAttribute('aria-pressed') !== 'true') await c0.click(); await ok(p);
    const e = (await tx(p)).find(t => t.montant === 2500); v(e?.vers === 'z' && e.objs?.[0].o === 'o3', 'compte de l\'objectif utilisé', e);
    // suppression d'un compte ou d'une opération
    await aller(p, 'mois'); await p.click(`.op[data-id="${e.id}"]`); await p.click('#fSuppr'); await pause(p); v(/200 \$ sur 3 000/.test(await carte(p, 3)), 'opération supprimée : l\'objectif redescend');
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
