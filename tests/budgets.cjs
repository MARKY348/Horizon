// Budgets : premier choix, création, accès, suppression, restauration. Usage : node tests/budgets.cjs
// Les règles de la base sont testées à part (tests/budgets.sql) ; ici, une fausse base qui les imite, partagée entre deux comptes.
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace(/rpc:async n=>[\s\S]*?\n from:\(\)=>chaine\(\)/, () => `rpc:async(n,a)=>window.PANNE?{data:null,error:new Error('fetch')}:JSON.parse(await serveur(JSON.stringify({n,a:a||{},moi:'id-'+lire().s}))),
 from:t=>table(t)`)
  .replace('const E=', `const table=t=>{const q={t,eq:{}};const p={select:()=>p,order:()=>p,range:()=>p,in:()=>p,eq:(c,v)=>{q.eq[c]=v;return p},maybeSingle:()=>{q.un=1;return p},update:o=>{q.maj=o;return p},upsert:o=>{q.ins=o;return p},then:(f,g)=>serveur(JSON.stringify({...q,moi:'id-'+lire().s})).then(JSON.parse).then(f,g)};return p};
const E=`);
let rates = 0, seq = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
const budgets = new Map(), membres = [], ops = [], docs = [];
const est = (b, u) => membres.some(m => m.b === b && m.u === u) && !budgets.get(b).sup;
const creer = (nom, perso, u) => { const id = ('BUDGET' + 'ABCDEFGHJK'[seq++] + 'XXXXXXXXXX').slice(0, 16); budgets.set(id, {id, nom, perso, proprio: u, sup: null}); membres.push({b: id, u}); return id; };
const serveur = j => {
  const {n, a, moi, t, eq, un, maj, ins} = JSON.parse(j), rep = (data, e) => JSON.stringify({data: data ?? null, error: e ? {message: e, code: e === 'Code inconnu' ? 'P0002' : 'P0001'} : null});
  const b = a && budgets.get(a.p_id || a.p_code);
  if (n === 'mes_budgets') return rep(membres.filter(m => m.u === moi).map(m => budgets.get(m.b)).filter(b => !b.sup || b.proprio === moi).map(b => ({id: b.id, nom: b.nom, perso: b.perso, mien: b.proprio === moi, membres: membres.filter(m => m.b === b.id).length, supprime_le: b.sup})));
  if (n === 'membres_de_mes_budgets') return rep(membres.filter(m => { const b = budgets.get(m.b); return b.proprio === moi && !b.perso && !b.sup; }).map(m => ({budget_id: m.b, user_id: m.u, nom: m.u === 'id-b@x.ca' ? 'Béa <b>' : 'a', courriel: m.u.slice(3), ajoute: '2026-12-20T15:00:00Z'})));
  if (n === 'budget_perso') return rep([...budgets.values()].find(b => b.perso && b.proprio === moi && !b.sup)?.id || creer('Personnel', true, moi));
  if (n === 'creer_budget') return rep(creer(a.p_nom, false, moi));
  if (n === 'rejoindre_budget') { if (!b || b.perso || b.sup) return rep(null, 'Code inconnu'); if (!membres.some(m => m.b === b.id && m.u === moi)) membres.push({b: b.id, u: moi}); return rep([{id: b.id, nom: b.nom}]); }
  if (n === 'quitter_budget') { const i = membres.findIndex(m => m.b === b.id && m.u === moi); membres.splice(i, 1); if (b.proprio === moi) b.proprio = membres.find(m => m.b === b.id).u; return rep(); }
  if (n === 'supprimer_budget') { if (b?.proprio !== moi) return rep(null, 'non'); b.sup = '2026-12-23T12:00:00Z'; return rep(); }
  if (n === 'restaurer_budget') { b.sup = null; return rep(); }
  if (t === 'budgets') { const x = budgets.get(eq.id); if (!x || !est(x.id, moi)) return rep(un ? null : []); if (maj) x.nom = maj.nom; return rep(un ? {nom: x.nom, cree: '', proprio: x.proprio} : [x]); }
  const T = t === 'operations' ? ops : t === 'documents' ? docs : null; if (!T) return rep([]);
  if (ins) { if (!est(ins.budget_id, moi)) return rep(null, 'refus'); T.push(ins); return rep(); }
  return rep(est(eq.budget_id, moi) ? T.filter(r => r.budget_id === eq.budget_id) : []);
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(RACINE, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream'}); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const ouvrir = async (mail, l = 390) => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: 2, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.exposeFunction('serveur', serveur);
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(m => { if (!localStorage.faux) localStorage.faux = JSON.stringify({u: {[m]: {p: 'motdepasse1', c: true}}, s: m}); }, mail);
    await p.goto(url); await p.waitForTimeout(500); return p;
  };
  const T = (p, s) => p.textContent(s).then(x => x.replace(/\s+/g, ' ')), pause = p => p.waitForTimeout(350), photo = (p, n) => process.env.PHOTO && p.screenshot({path: process.env.PHOTO + n + '.png', fullPage: true});
  const noms = p => p.$$eval('#espSel option:not([value=__gerer])', l => l.map(o => o.textContent).join()), revenir = async p => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause(p); };
  const carte = nom => `#budListe .bud:has-text("${nom}")`;

  const a = await ouvrir('a@x.ca', 1200);
  v(await a.isVisible('#choix') && budgets.size === 0, 'nouveau compte : demande quel budget créer, rien de créé d\'office'); await photo(a, 'choix-ordi');
  await a.check('input[value=partage]'); await a.click('#chGo');
  v(/Donne un nom/.test(await T(a, '#chErr')), 'budget à partager : nom demandé');
  await a.fill('#chNom', 'Couple'); await a.click('#chGo'); await pause(a);
  const couple = [...budgets.keys()][0];
  v(!await a.isVisible('#choix') && await noms(a) === 'Couple' && budgets.size === 1, 'seulement un budget conjoint, aucun personnel');
  await a.reload(); await pause(a); v(!await a.isVisible('#choix') && await noms(a) === 'Couple', 'rouvrir : pas de nouvelle question');
  ops.push({budget_id: couple, id: 'o1', donnees: {type: 'dep', montant: 1234, cat: 'epicerie', date: new Date().toLocaleDateString('en-CA'), note: 'Pain', cree: ''}});

  const p = await ouvrir('b@x.ca'); await photo(p, 'choix-tel');
  await p.check('input[value=code]'); await p.fill('#chCode', 'ZZZZ-ZZZZ-ZZZZ-ZZZZ'); await p.click('#chGo'); await pause(p);
  v(/Aucun budget/.test(await T(p, '#chErr')) && await p.isVisible('#choix'), 'mauvais code : message, reste sur le choix');
  await p.fill('#chCode', couple.match(/.{4}/g).join('-')); await p.click('#chGo'); await pause(p);
  v(await noms(p) === 'Couple' && !await p.isVisible('#choix'), 'code reçu : rejoint sans budget personnel');
  await p.evaluate(() => { location.hash = 'budgets'; }); await pause(p);
  v(!/Qui a accès/.test(await T(p, '#budListe')) && /Quitter/.test(await T(p, '#budListe')) && !await p.locator('[data-act=demSup]').count(), 'membre : pas de liste des accès, peut quitter mais pas supprimer');

  await a.reload(); await pause(a); await a.evaluate(() => { location.hash = 'budgets'; }); await pause(a);
  const liste = await T(a, '#budListe');
  v(/Qui a accès \(2\)/.test(liste) && /Béa <b>/.test(liste) && /b@x\.ca/.test(liste) && /a@x\.ca \(toi\)/.test(liste), 'créateur : voit nom et courriel des personnes'); await photo(a, 'page-ordi');
  await a.click('#budCreD summary'); await a.click('#budPerso'); await pause(a);
  v(await noms(a) === 'Personnel,Couple' && !await a.isVisible('#budPerso'), 'budget personnel créé après coup');
  await a.click(carte('Personnel') + ' [data-act=modifier]'); await a.fill('#budListe input', 'Mes affaires'); await a.click('[data-act=nom]'); await pause(a);
  v(await noms(a) === 'Mes affaires,Couple', 'budget personnel renommé');
  await a.click(carte('Mes affaires') + ' [data-act=demSup]'); await a.click('[data-act=annuler]'); v(await noms(a) === 'Mes affaires,Couple', 'annuler ne supprime rien');
  await a.click(carte('Mes affaires') + ' [data-act=demSup]'); await a.click('[data-act=supprimer]'); await pause(a);
  v(await noms(a) === 'Couple' && await a.inputValue('#espSel') === couple, 'budget personnel supprimé, l\'autre s\'affiche');
  await a.reload(); await pause(a); v(await noms(a) === 'Couple', 'il ne revient pas en rouvrant');

  await a.evaluate(() => { location.hash = 'budgets'; }); await pause(a); await a.click('[data-act=demSup]');
  v(/1 autre personne perdra/.test(await T(a, '#budListe .boite')), 'budget partagé : avertit pour les autres'); await photo(a, 'supprimer');
  await a.evaluate(() => { window.PANNE = 1; }); await a.click('[data-act=supprimer]'); await pause(a);
  v(await noms(a) === 'Couple' && /Échec/.test(await T(a, '#tMsg')), 'panne pendant la suppression : rien ne change');
  await a.evaluate(() => { window.PANNE = 0; }); await a.click('[data-act=supprimer]'); await pause(a);
  v(await a.isVisible('#choix') && /Mes affaires/.test(await T(a, '#chCorb')), 'plus aucun budget : le choix revient, avec la restauration'); await photo(a, 'vide');
  await revenir(p); v(await p.isVisible('#choix'), 'membre : le budget supprimé disparaît');
  await a.click(`[data-rest="${couple}"]`); await pause(a);
  v(!await a.isVisible('#choix') && await a.inputValue('#espSel') === couple, 'budget restauré');
  await a.evaluate(() => { location.hash = 'mois'; }); await pause(a); v(/Pain/.test(await T(a, '#v-mois')), 'ses opérations sont là');
  await revenir(p); await p.evaluate(() => { location.hash = 'mois'; }); await pause(p);
  v(!await p.isVisible('#choix') && /Pain/.test(await T(p, '#v-mois')), 'membre : le budget restauré revient');

  await a.evaluate(() => { location.hash = 'budgets'; }); await pause(a);
  await a.evaluate(() => { document.getElementById('budCreD').open = true; }); await a.fill('#budNom', 'Vacances'); await a.click('#budCreer'); await pause(a);
  await a.click(carte('Vacances') + ' [data-act=demSup]'); await a.click('[data-act=supprimer]'); await pause(a); await a.click('#tUndo'); await pause(a);
  v(await noms(a) === 'Couple,Vacances' && /Vacances/.test(await a.$eval('#espSel', s => s.selectedOptions[0].textContent)), 'supprimer puis annuler remet le budget à l\'écran');
  await a.click(carte('Couple') + ' [data-act=demSup]'); await a.click('[data-act=quitter]'); await pause(a);
  v(await noms(a) === 'Vacances' && budgets.get(couple).proprio === 'id-b@x.ca' && !budgets.get(couple).sup, 'le créateur se retire : le budget reste à l\'autre personne');
  await p.evaluate(() => { location.hash = 'budgets'; }); await revenir(p); await photo(p, 'page-tel');
  await p.evaluate(() => { localStorage['boussole-sp'] = 'partage'; location.hash = 'categories'; }); await p.reload(); await pause(p);
  v(await p.isVisible('#compteBox') && !/Partage|Catégories|Récurrentes|Importer/.test(await T(p, '#sousNav')), 'Réglages s\'ouvre sur le compte, même avec un ancien onglet en mémoire');
  v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement sur téléphone');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
