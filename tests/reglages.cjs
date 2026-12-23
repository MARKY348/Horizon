// Pages Récurrentes, Budgets (catégories) et Réglages (compte). Usage : node tests/reglages.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const PAGE = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8').replace(/\}\s*<\/script>\s*<\/body>/, m => ';window.X=s=>eval(s);' + m);
const E = (p, f, a) => p.evaluate(([s, a]) => X('(' + s + ')')(a), [f.toString(), a]);
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace('from:()=>chaine()', 'from:t=>table(t)')
  .replace(/updateUser:async[^\n]*\n/, `updateUser:async a=>{const o=lire(),u={id:'id-'+o.s,email:o.s};if(window.REFUSC)return {data:{user:null},error:new Error('Email address cannot be used as it is not authorized')};if(a.email){if(o.u[a.email])return {data:{user:null},error:new Error('A user with this email address has already been registered')};appels.push(['courriel',a.email]);u.new_email=a.email}else{o.u[o.s].p=a.password;ecrire(o)}return {data:{user:u},error:null}},\n`)
  .replace('const E=', `window.B={operations:new Map(),documents:new Map()};for(const o of window.OPS||[])B.operations.set(o.id,{...o,supprime:false});for(const [k,d] of Object.entries(window.DOCS||{}))B.documents.set(k,{cle:k,donnees:d});
const table=t=>{const T=B[t];if(!T)return chaine();const cle=r=>t==='documents'?r.cle:r.id;let id=null,maj=null;const q={select:()=>q,order:()=>q,range:()=>q,eq:(c,v)=>{if(c==='id')id=v;return q},update:o=>{maj=o;return q},upsert:async r=>{r=JSON.parse(JSON.stringify(r));if(window.REFUS)return {error:new Error('refus')};T.set(cle(r),r);return {error:null}},then:ok=>{if(maj&&T.has(id))Object.assign(T.get(id),maj);return ok({data:[...T.values()],error:null})}};return q};
const E=`);
let rates = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const op = (id, date, montant, note) => ({id, donnees: {type: 'dep', cat: 'loisirs', montant, date, note, cree: date}});
  const ops = [...['09', '10', '11'].map(m => op('n' + m, `2026-${m}-08`, 1999, 'Netflix')), op('n12', '2026-12-08', 2299, 'Netflix'), ...['09', '10', '11', '12'].map(m => op('g' + m, `2026-${m}-12`, 4500, 'Gym Actif'))];
  const cpt = (id, nom) => ({id, nom, type: 'cheque', genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant: 1000000}]});
  const rec1 = {id: 'r1', type: 'dep', cat: 'loisirs', montant: 1999, note: 'Netflix', jour: 8, debut: '2026-09', ignores: ['2026-10']};
  const docs = {comptes: {items: [cpt('k1', 'Chèque'), cpt('k2', 'Épargne')]}, recurrents: {items: [rec1, {id: 'r2', type: 'rev', cat: 'salaire', montant: 300000, note: 'Paie', jour: 1, debut: '2026-09', ignores: []}]}, annuelles: {items: [{id: 'a1', nom: 'Immatriculation', montant: 24000, mois: 3}]}};
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' '));
  const doc = (p, k) => p.evaluate(k => B.documents.get(k)?.donnees, k);
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, timezoneId: 'America/Toronto', deviceScaleFactor: process.env.PHOTO ? 2 : 1})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); if (!process.env.PHOTO) await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d]) => { window.OPS = o; window.DOCS = d; localStorage.faux ||= JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}, 'pris@x.ca': {p: 'x', c: true}}, s: 'a@x.ca'}); }, [ops, docs]);
    const pause = () => p.waitForTimeout(200), photo = async (n, plein) => { if (process.env.PHOTO) await p.screenshot({path: `${process.env.PHOTO}/${l}-${n}.png`, fullPage: !!plein}); };
    const aller = async h => { await p.evaluate(h => { location.hash = h; }, h); await pause(); };
    const large = async n => v(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement : ' + n);
    await p.goto(url + '#abonnements'); await p.waitForTimeout(600);
    // Récurrentes
    v(await p.isVisible('#v-recurrentes') && await p.getAttribute('#n-recurrentes', 'aria-current') === 'page', 'l\'ancien lien Abonnements mène à Récurrentes');
    const lst = await N(p, '#recEdit');
    v(/Dépenses20 \$? ?|Dépenses19,99/.test(lst) && /Netflix/.test(lst) && /Revenus/.test(lst) && /dernier paiement : 22,99/.test(lst), 'liste par type, avec la hausse de prix signalée');
    v(await p.inputValue('#an-a1') === 'Immatriculation', 'dépenses annuelles sur la même page');
    v(/Gym Actif/.test(await N(p, '#abListe')) && !/Netflix/.test(await N(p, '#abListe')), 'repérées : seulement celles qui ne sont pas suivies');
    await photo('recurrentes', true); await large('Récurrentes');
    await p.click('#rcNouv'); await p.click('#rcOk'); v(/montant/.test(await N(p, '#rcErr')), 'ajout sans montant refusé');
    await p.fill('#rcM', '1 250,00'); await p.fill('#rcNote', 'Loyer'); await p.selectOption('#rcCat', 'logement'); await p.fill('#rcJour', '45'); await p.click('#rcOk'); v(/1 à 31/.test(await N(p, '#rcErr')), 'jour impossible refusé');
    await p.fill('#rcJour', '1'); await p.selectOption('#rcCpt', 'k1'); await photo('ajout'); await p.evaluate(() => { window.REFUS = 1; }); await p.click('#rcOk'); await pause();
    v(/Échec/.test(await N(p, '#rcErr')) && await p.inputValue('#rcM') === '1 250,00' && (await doc(p, 'recurrents')).items.length === 2, 'panne : le formulaire reste rempli, rien ne change');
    await p.evaluate(() => { window.REFUS = 0; }); await p.click('#rcOk'); await pause(); let it = (await doc(p, 'recurrents')).items;
    v(it.length === 3 && it[2].montant === 125000 && it[2].debut === '2026-12' && it[2].compte === 'k1' && !await p.isVisible('#rcForm'), 'loyer ajouté sans créer d\'opération');
    v(await E(p, () => aConfirmer().some(r => r.note === 'Loyer')) && await p.evaluate(() => B.operations.size) === 8, 'proposé à confirmer ce mois-ci');
    await p.click('[data-rmod=r1]'); await p.fill('#rcM', '22,99'); await p.click('#rcOk'); await pause(); it = (await doc(p, 'recurrents')).items;
    v(it[0].montant === 2299 && it[0].debut === '2026-09' && it[0].ignores[0] === '2026-10' && !/dernier paiement/.test(await N(p, '#recEdit')), 'montant modifié, début et mois ignorés conservés');
    v(await p.evaluate(() => B.operations.get('n09').donnees.montant) === 1999, 'les opérations déjà inscrites ne changent pas');
    await p.click('#rcNouv'); await p.selectOption('#rcType', 'vir'); v(!await p.isVisible('#rcCat') && await p.isVisible('#rcVers') && !await p.isVisible('#rcObj'), 'virement : deux comptes, pas de catégorie');
    await p.fill('#rcM', '100'); await p.fill('#rcJour', '5'); await p.selectOption('#rcCpt', 'k1'); await p.selectOption('#rcVers', 'k1'); await p.click('#rcOk'); v(/différents/.test(await N(p, '#rcErr')), 'même compte refusé'); await p.selectOption('#rcVers', 'k2'); await p.click('#rcOk'); await pause();
    v(/Virements entre comptes100/.test(await N(p, '#recEdit')) && (await doc(p, 'recurrents')).items[3].cat === 'virement', 'virement récurrent ajouté');
    await p.click('[data-rdel=r1]'); await pause(); v((await doc(p, 'recurrents')).items.length === 3, 'arrêtée'); await p.click('#tUndo'); await pause(); v((await doc(p, 'recurrents')).items.length === 4, 'annuler la remet');
    await p.click('[data-abs]'); await pause(); v(/Gym Actif/.test(await N(p, '#recEdit')) && !/Gym/.test(await N(p, '#abListe')), '« Suivre » la déplace dans Chaque mois');
    // Budgets
    await aller('montants');
    v(await p.isVisible('#catEdit') && /Personnel/.test(await N(p, '#catTitre')) && await p.isVisible('#budListe') && await p.locator('#catTitre').evaluate(e => e.getBoundingClientRect().top < 300), 'catégories sous les budgets, avec le nom du budget');
    await p.fill('#cp-epicerie', '650'); v(await p.locator('#catActs').evaluate(e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top > 0; }), 'Enregistrer reste à l\'écran pendant la modification'); await photo('budgets-cats');
    await p.clock.runFor(1000); await p.reload(); await p.waitForTimeout(600); v(await p.inputValue('#cp-epicerie') === '650', 'changement non enregistré retrouvé après rechargement');
    await p.click('#catSave'); await pause(); v((await doc(p, 'reglages')).cats.find(c => c.id === 'epicerie').plafond === 65000, 'budget de la catégorie enregistré');
    await aller('budgets'); await p.evaluate(() => scrollTo(0, 0)); await photo('budgets'); await large('Budgets');
    await p.click('[data-act=cats]'); await pause(); v(await p.locator('#catTitre').evaluate(e => { const t = e.getBoundingClientRect().top; return t >= 0 && t < 400; }), 'bouton « Catégories et montants »');
    // Réglages
    await p.evaluate(() => { localStorage['boussole-sp'] = 'recurrentes'; }); await aller('categories'); await p.reload(); await p.waitForTimeout(600);
    v((await p.locator('#sousNav button:visible').allTextContents()).join() === 'Compte,Apparence,Langue,Rappels,Appareils et données' && await p.isVisible('#compteBox'), 'Réglages : seulement le compte et l\'application'); await photo('reglages'); await large('Réglages');
    await p.click('#cmOuv'); await p.fill('#cmMail', 'neuf@x.ca'); await p.fill('#cmMdp', 'mauvais00'); await p.click('#cmGo'); await pause(); v(/actuel est incorrect/.test(await N(p, '#cmErr')) && !await p.evaluate(() => appels.some(a => a[0] === 'courriel')), 'courriel : mauvais mot de passe, rien n\'est demandé'); await photo('courriel');
    await p.fill('#cmMdp', 'motdepasse1'); await p.fill('#cmMail', 'pris@x.ca'); await p.click('#cmGo'); await pause(); v(/autre compte/.test(await N(p, '#cmErr')), 'courriel : adresse déjà utilisée');
    await p.evaluate(() => { window.REFUSC = 1; }); await p.fill('#cmMail', 'neuf@x.ca'); await p.click('#cmGo'); await pause(); v(/pas pu être envoyé.*pas changé/.test(await N(p, '#cmErr')), 'courriel : envoi refusé, expliqué');
    await p.evaluate(() => { window.REFUSC = 0; }); await p.click('#cmGo'); await pause(); v(await N(p, '#sbMail') === 'a@x.ca' && /attente de confirmation : neuf@x\.ca/.test(await N(p, '#sbMailAtt')), 'courriel : l\'ancienne adresse reste jusqu\'à la confirmation');
    await p.click('#mpOuv'); await p.fill('#mpAct', 'motdepasse1'); await p.fill('#mpNouv', 'court'); await p.click('#mpGo'); v(/8 caractères/.test(await N(p, '#mpErr')), 'mot de passe trop court refusé');
    await p.fill('#mpNouv', 'nouveaumdp2'); await p.click('#mpGo'); await pause(); v(!await p.isVisible('#mpForm') && await p.inputValue('#mpNouv') === '' && await p.evaluate(() => JSON.parse(localStorage.faux).u['a@x.ca'].p) === 'nouveaumdp2', 'mot de passe changé');
    await p.click('#mpOuv'); await p.fill('#mpAct', 'motdepasse1'); await p.fill('#mpNouv', 'autrechose3'); await p.click('#mpGo'); await pause(); v(/actuel est incorrect/.test(await N(p, '#mpErr')), 'ancien mot de passe refusé');
    // Le reste a une place
    await aller('importer'); v(await p.isVisible('#impFileT'), 'import : sa propre page'); await photo('importer'); await large('Importer');
    await aller('annee'); v(await p.isVisible('#export'), 'export CSV dans la page Année'); if (l < 900) { await p.evaluate(() => scrollTo(0, 0)); }
    await p.click('#menuBtn'); await pause(); await photo('menu');
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
