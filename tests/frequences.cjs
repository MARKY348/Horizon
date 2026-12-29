// Fréquence au choix des récurrentes (dépense, revenu, épargne, virement). Usage : node tests/frequences.cjs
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
    await p.clock.install({time: new Date('2026-12-29T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); if (!process.env.PHOTO) await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    await p.goto(url + '#accueil'); await p.waitForTimeout(500); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const aller = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); };
  const photo = (p, n) => process.env.PHOTO ? p.screenshot({path: `${process.env.PHOTO}-${n}.png`, style: '#toast{visibility:hidden}'}) : null;
  const op = (id, montant, date, note = '', plus = {}) => ({id, donnees: {type: 'dep', cat: 'transport', montant, date, note, cree: date, ...plus}});
  const cats = [{id: 'transport', nom: 'Transport', type: 'dep', plafond: 0}, {id: 'epicerie', nom: 'Épicerie', type: 'dep', plafond: 0}, {id: 'salaire', nom: 'Salaire', type: 'rev', plafond: 0}, {id: 'epargne', nom: 'Épargne', type: 'epa', plafond: 0}];
  const cpt = (id, nom) => ({id, nom, type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 100000}]});
  const rec = (id, plus) => ({id, type: 'dep', cat: 'transport', montant: 10000, note: id, jour: 5, debut: '2026-01', ignores: [], ...plus});
  const docs = {reglages: {cats}, comptes: {items: [cpt('c1', 'Chèque'), cpt('c2', 'Épargne')]}, recurrents: {items: [rec('vieux', {jour: 31, debut: '2026-11'})]}};
  const recs = p => p.evaluate(() => B.documents.get('recurrents').donnees.items), txs = p => p.evaluate(() => [...B.operations.values()].filter(x => !x.supprime).map(x => x.donnees)), pause = p => p.waitForTimeout(150);
  const tient = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#feuille,#rcForm,.abl,.recl,.prevu')].every(e => e.scrollWidth <= e.clientWidth + 1));
  const dates = (p, r, a, b) => E(p, ([r, a, b]) => datesRec(r, a, b).join(' '), [r, a, b]);

  let p = await ouvrir([], docs);
  const D = async (r, a, b, attendu, t) => { const x = await dates(p, r, a, b); v(x === attendu, t + (x === attendu ? '' : ' : ' + x)); };
  const q = (tous, unite, ech) => ({tous, unite, ech, debut: ech.slice(0, 7), jour: +ech.slice(8)});
  await D(q(2, 'sem', '2026-12-18'), '2027-01-01', '2027-01-31', '2027-01-01 2027-01-15 2027-01-29', 'aux 2 semaines : trois paies en janvier');
  await D(q(1, 'sem', '2026-03-02'), '2026-03-01', '2026-03-31', '2026-03-02 2026-03-09 2026-03-16 2026-03-23 2026-03-30', 'chaque semaine, malgré le changement d\'heure');
  await D(q(10, 'jour', '2026-12-29'), '2026-12-01', '2027-01-20', '2026-12-29 2027-01-08 2027-01-18', 'aux 10 jours, rien avant la première date');
  await D(q(3, 'mois', '2026-11-30'), '2026-12-01', '2027-08-31', '2027-02-28 2027-05-30 2027-08-30', 'aux 3 mois : fin de février ajustée, puis retour au 30');
  await D(q(1, 'an', '2024-02-29'), '2026-01-01', '2028-12-31', '2026-02-28 2027-02-28 2028-02-29', 'chaque année');
  await D(q(2, 'an', '2026-06-01'), '2026-01-01', '2030-12-31', '2026-06-01 2028-06-01 2030-06-01', 'aux 2 ans');
  await D({debut: '2026-11', jour: 31}, '2026-10-01', '2027-02-28', '2026-11-30 2026-12-31 2027-01-31 2027-02-28', 'mensuelle d\'avant la 1.31 : inchangée');
  v(await E(p, () => suivanteRec({tous: 5, unite: 'an', ech: '2022-01-15', debut: '2022-01', jour: 15}, '2022-01-16')) === '2027-01-15', 'prochaine fois, 5 ans plus loin');
  await p.context().close();

  await Promise.all([390, 1280].map(async l => {
    const p = await ouvrir([], docs, l), V = (ok, t, d) => v(ok, l + ' : ' + t + (ok ? '' : ' : ' + JSON.stringify(d)));
    // Page Récurrentes : une paie aux 2 semaines
    await aller(p, 'recurrentes'); await p.click('#rcNouv');
    V(await p.inputValue('#rcFreq') === '1mois' && await p.isVisible('#rcJour') && !await p.isVisible('#rcDate') && !await p.isVisible('#rcN'), 'chaque mois par défaut');
    await p.selectOption('#rcType', 'rev'); await p.fill('#rcM', '1500'); await p.fill('#rcNote', 'Paie'); await p.selectOption('#rcFreq', '2sem'); await p.selectOption('#rcCpt', 'c1');
    V(!await p.isVisible('#rcJour') && !await p.isVisible('#rcDeb') && await p.isVisible('#rcDate'), 'la date remplace le jour du mois');
    await p.click('#rcOk'); V(/prochaine date/.test(await N(p, '#rcErr')), 'date exigée');
    await p.fill('#rcDate', '2026-12-17'); V(/31 déc.*14 janv.* 2027.*28 janv/.test(await N(p, '#rcSuite')), 'les dates suivantes s\'affichent', await N(p, '#rcSuite')); V(await tient(p), 'formulaire sans débordement'); await photo(p, l + '-formulaire');
    await p.click('#rcOk'); await pause(p); let r = (await recs(p))[1];
    V(r.tous === 2 && r.unite === 'sem' && r.ech === '2026-12-17' && r.type === 'rev', 'enregistrée', r); V((await recs(p))[0].unite === undefined && (await recs(p))[0].jour === 31, 'l\'ancienne récurrente reste intacte');
    V(/aux 2 semaines · prochaine fois : 31 déc/.test(await N(p, '#recEdit')) && /3 250 \$ \/ mois/.test(await N(p, '#recEdit')), 'liste : fréquence, prochaine date, montant par mois', await N(p, '#recEdit'));
    // Confirmer
    await aller(p, 'mois'); V(await p.$$eval('#recBox [data-ok*="@"]', x => x.length) === 2, 'deux paies à confirmer en décembre'); V(await tient(p), 'à confirmer sans débordement'); await photo(p, l + '-confirmer');
    await p.click('#recBox [data-ok$="@2026-12-17"]'); await pause(p); let t = await txs(p);
    V(t.length === 1 && t[0].date === '2026-12-17' && t[0].recd === '2026-12-17' && t[0].compte === 'c1' && await p.$$eval('#recBox [data-ok*="@"]', x => x.length) === 1, 'une paie confirmée, l\'autre reste', t);
    // Déposée un autre jour : pas reproposée
    await p.click('#ops .op[data-id]'); await p.fill('#fDate', '2026-12-16'); await p.click('#feuille [type=submit]'); await pause(p); t = await txs(p);
    V(t[0].date === '2026-12-16' && t[0].recd === '2026-12-17' && await p.$$eval('#recBox [data-ok*="@"]', x => x.length) === 1, 'date changée : pas proposée de nouveau', t);
    await p.click('#recBox [data-skip$="@2026-12-31"]'); await pause(p); V((await recs(p))[1].ignores.join() === '2026-12-31' && !await p.$('#recBox [data-ok*="@"]') && await E(p, () => prevusMois(2027, 1).filter(x => x.type === 'rev').length) === 2, 'pas cette fois : seulement cette date');
    // Modifier le montant seulement, puis revenir à chaque mois
    await aller(p, 'recurrentes'); await p.click('[data-rmod^=r]:not([data-rmod=vieux])'); V(await p.inputValue('#rcFreq') === '2sem' && await p.inputValue('#rcDate') === '2027-01-14', 'modifier : prochaine date proposée', await p.inputValue('#rcDate'));
    await p.fill('#rcM', '1600'); await p.click('#rcOk'); await pause(p); r = (await recs(p))[1]; V(r.montant === 160000 && r.ech === '2026-12-17', 'montant modifié, dates inchangées', r);
    await p.click('[data-rmod^=r]:not([data-rmod=vieux])'); await p.selectOption('#rcFreq', '1mois'); V(await p.isVisible('#rcJour') && await p.isVisible('#rcDeb'), 'retour à chaque mois : jour et mois de départ'); await p.fill('#rcJour', '15'); await p.selectOption('#rcDeb', '2027-01'); await p.click('#rcOk'); await pause(p); r = (await recs(p))[1];
    V(!('unite' in r) && !('ech' in r) && !('tous' in r) && r.jour === 15 && r.debut === '2027-01', 'redevenue mensuelle', r);
    // Intervalle libre sur l'ancienne mensuelle
    await p.click('[data-rmod=vieux]'); await p.selectOption('#rcFreq', 'autre'); await p.fill('#rcN', '0'); await p.click('#rcOk'); V(/Entre un nombre/.test(await N(p, '#rcErr')), 'nombre impossible refusé');
    await p.fill('#rcN', '6'); await p.selectOption('#rcU', 'sem'); await p.fill('#rcDate', '2027-01-08'); V(await tient(p), 'intervalle libre sans débordement'); await photo(p, l + '-autre'); await p.click('#rcOk'); await pause(p); r = (await recs(p))[0]; V(r.tous === 6 && r.unite === 'sem' && r.ech === '2027-01-08' && /aux 6 semaines/.test(await N(p, '#recEdit')), 'aux 6 semaines', r);
    // Saisie rapide : les quatre types
    const saisir = async (type, freq, n, u) => {
      await aller(p, 'accueil'); await aller(p, 'mois'); await p.click('#fab'); await p.click(`#fType [data-t=${type}]`); await p.fill('#montant', '50'); await p.fill('#fDate', '2026-12-28'); await p.fill('#fNote', 'S' + type);
      if (type !== 'vir') { const c = p.locator('#fCats button').first(); await c.click(); } await p.selectOption('#fCpt', 'c1'); if (type === 'vir') await p.selectOption('#fVers', 'c2');
      const cache = !await p.isVisible('#fFreq'); await p.check('#fRec'); await p.selectOption('#fFreq', freq); if (n) { await p.fill('#fN', n); await p.selectOption('#fU', u); }
      V(cache && await tient(p), type + ' : fréquence visible une fois « Répéter » coché'); if (type === 'rev') { await p.locator('#fFreqL').scrollIntoViewIfNeeded(); await photo(p, l + '-saisie'); }
      await p.click('#feuille [type=submit]'); await pause(p); return [(await recs(p)).at(-1), (await txs(p)).at(-1), await N(p, '#tMsg')];
    };
    let [a, b1, m] = await saisir('rev', '2sem'); V(a.type === 'rev' && a.tous === 2 && b1.rec === a.id && b1.recd === '2026-12-28' && /répétée aux 2 semaines/.test(m), 'revenu aux 2 semaines', [a, b1, m]);
    [a, b1] = await saisir('dep', '1sem'); V(a.type === 'dep' && a.tous === 1 && a.unite === 'sem', 'dépense chaque semaine', a);
    [a, b1] = await saisir('epa', 'autre', '4', 'sem'); V(a.type === 'epa' && a.tous === 4 && a.unite === 'sem', 'épargne aux 4 semaines', a);
    [a, b1] = await saisir('vir', '1mois'); V(a.type === 'vir' && !('unite' in a) && a.jour === 28 && a.debut === '2026-12' && !('recd' in b1) && a.vers === 'c2', 'virement chaque mois, comme avant', [a, b1]);
    [a, b1] = await saisir('vir', '3mois'); V(a.type === 'vir' && a.tous === 3 && a.unite === 'mois' && a.vers === 'c2', 'virement aux 3 mois', a);
    // Calendrier de janvier
    await aller(p, 'calendrier'); await p.click('#kSuiv'); await pause(p); await p.click('[data-j="2027-01-11"]'); V(/Srev/.test(await N(p, '#kJour')) && /Sdep/.test(await N(p, '#kJour')), 'calendrier : prévues au bon jour', await N(p, '#kJour')); await photo(p, l + '-calendrier');
    const nb = (await txs(p)).length; await p.click('#kJour [data-krec]'); await pause(p); t = (await txs(p)).at(-1); V((await txs(p)).length === nb + 1 && t.date === '2027-01-11' && t.recd === '2027-01-11', 'ajoutée depuis le calendrier, à la bonne date', t);
    await p.context().close();
  }));
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
