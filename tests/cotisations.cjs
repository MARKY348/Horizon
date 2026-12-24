// Placements : titulaire de chaque compte et cotisations restantes par personne. Usage : node tests/cotisations.cjs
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
  const cpt = (id, nom, type, montant) => ({id, nom, type, genre: 'actif', ajust: [{date: '2026-01-01', ts: '', montant}]});
  const op = (id, vers, montant) => ({id, donnees: {type: 'epa', cat: 'epargne', montant, date: '2026-06-01', note: '', cree: '2026-06-01', compte: 'a', vers, cpt: 1}});
  const items = [cpt('a', 'Chèque', 'cheque', 5000000), cpt('c', 'CELI RBC', 'celi', 659036), cpt('d', 'CELI Desj', 'celi', 100000), cpt('e', 'CELIAPP 1', 'celiapp', 1000000), cpt('f', 'CELIAPP 2', 'celiapp', 200000), cpt('m', 'Fonds commun', 'placement', 300000)];
  const ops = [op('o1', 'c', 100000), op('o2', 'd', 750000), op('o3', 'e', 300000), op('o4', 'f', 50000)];
  const ouvrir = async (l, docs, jour = '2026-12-24') => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: process.env.PHOTO ? 2 : 1, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date(jour + 'T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([d, o]) => { window.DOCS = d; window.OPS = o; localStorage['boussole-theme'] = JSON.stringify({mode: 'dark', acc: 'rose', fond: 'lavande'}); localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [docs, ops]);
    await p.goto(url + '#placements'); await p.waitForTimeout(600); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s+/g, ' ')), pause = p => p.waitForTimeout(200);
  const aller = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await pause(p); };
  const groupes = (p, i) => p.$$eval(`.regc:nth-of-type(${i}) .regp`, l => l.map(x => x.textContent.replace(/\s+/g, ' ')));
  const plc = p => p.evaluate(() => B.documents.get('placements')?.donnees), cpts = p => p.evaluate(() => B.documents.get('comptes').donnees.items);
  const large = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(l, {comptes: {items}, placements: {epm: 30000, rend: 5}});
    const vn = await N(p, '#pVn'), proj = await N(p, '#pProj');
    v(!await p.$('.regp') && /CELI RBC, CELI Desj/.test(await N(p, '#pReg')) && /8 500 \$ sur 7 000 \$/.test(await N(p, '#pReg')), 'sans personne : affichage d\'avant', await N(p, '#pReg'));
    await p.click('#pTitD summary');
    await p.fill('#pNouvP', 'Marc'); await p.click('#pAjP'); await pause(p); await p.fill('#pNouvP', '<b>Ève</b>'); await p.keyboard.press('Enter'); await pause(p);
    await p.fill('#pNouvP', 'marc'); await p.click('#pAjP'); await pause(p);
    v((await plc(p)).personnes.length === 2 && (await plc(p)).epm === 30000, 'deux personnes, sans doublon, projection gardée', await plc(p));
    await p.selectOption('[data-ptc=c]', {label: 'Marc'}); await pause(p); await p.selectOption('[data-ptc=d]', {label: '<b>Ève</b>'}); await pause(p); await p.selectOption('[data-ptc=e]', {label: 'Marc'}); await pause(p);
    let g = await groupes(p, 1);
    v(g.length === 2 && /^Marc.*1 000 \$ sur 7 000 \$.*Reste 6 000 \$/.test(g[0]) && /^<b>Ève<\/b>.*7 500 \$ sur 7 000 \$.*Dépassement de 500 \$/.test(g[1]), 'CELI : cotisations et reste séparés', g);
    g = await groupes(p, 3); v(g.length === 2 && /^Marc.*Reste 5 000/.test(g[0]) && /^Sans titulaire.*500 \$.*Choisis le titulaire/.test(g[1]) && !/ sur /.test(g[1]), 'CELIAPP sans titulaire : pas de reste trompeur', g);
    await p.click('.regc:nth-of-type(3) [data-pdr]'); v(await p.getAttribute('#pgCapp', 'placeholder') === '10000', 'déjà cotisé proposé : solde de départ'); await p.fill('#pdCapp', '16 000'); await p.click('#pdOk'); await pause(p);
    await p.click('.regc:nth-of-type(1) .regp:nth-of-type(2) [data-pdr]'); v(await p.inputValue('#pdCapp') === '', 'les droits d\'une personne ne se mêlent pas à ceux de l\'autre');
    await p.fill('#pdCeli', '24000'); await p.fill('#pgCeli', '500'); await p.fill('#pdCapp', '8000'); await p.click('#pdOk'); await pause(p);
    v(/^Marc.*total en 2026\) : 16 000 \$Déjà cotisé : 13 000 \$ \(81 %\).*Reste 3 000 \$ à cotiser/.test((await groupes(p, 3))[0]) && /: 24 000 \$Déjà cotisé : 8 000 \$.*Reste 16 000/.test((await groupes(p, 1))[1]) && /^<b>Ève.*Reste 8 000/.test((await groupes(p, 3))[1]), 'chacun ses droits, même sans compte', [await groupes(p, 1), await groupes(p, 3)]);
    v(await p.$eval('.regc:nth-of-type(3) .jauge i', x => x.style.width) === '81%', 'barre remplie selon le total cotisé');
    v(await N(p, '#pVn') === vn && await N(p, '#pProj') === proj, 'valeur nette et projection inchangées');
    v(await large(p), 'aucun débordement');
    if (process.env.PHOTO) { await p.locator('.regc').first().scrollIntoViewIfNeeded(); await p.screenshot({path: `${process.env.PHOTO}-${l}.png`, fullPage: true, style: '#toast,.fab,#fabAI,#fabRecu{visibility:hidden}'}); }
    // renommer, retirer, annuler
    await p.fill('[data-pnom] >> nth=1', 'Ève'); await p.press('[data-pnom] >> nth=1', 'Tab'); await pause(p); v(/Ève/.test((await groupes(p, 1))[1]) && !/<b>/.test((await groupes(p, 1))[1]) && await p.$$eval('[data-ptc=d] option', o => o.map(x => x.textContent).join()) === 'Commun ou non précisé,Marc,Ève', 'renommer suit partout');
    await p.click('[data-psup] >> nth=0'); await pause(p); v(!(await groupes(p, 1)).some(x => /^Marc/.test(x)) && (await cpts(p)).length === items.length, 'retirer une personne garde ses comptes');
    await p.click('#tUndo'); await pause(p); v((await groupes(p, 3)).some(x => /^Marc.*Reste 3 000/.test(x)), 'Annuler ramène la personne et ses droits', await groupes(p, 3));
    // Comptes et rapports
    await aller(p, 'comptes'); v(/CELI · Marc/.test(await N(p, '[data-cpt=c]')) && !/·/.test(await N(p, '[data-cpt=m]')), 'titulaire visible dans Comptes');
    await p.click('#cNouv'); v(!await p.isVisible('#cfTit'), 'pas de titulaire pour un compte chèque');
    await p.fill('#cfNom', 'CELI Léo'); await p.selectOption('#cfType', 'celi'); await p.selectOption('#cfTit', '+'); await p.click('#cfOk'); await pause(p); v((await cpts(p)).length === items.length, 'nouvelle personne sans nom : refusé');
    await p.fill('#cfTitN', 'Léo'); await p.click('#cfOk'); await pause(p); v(/CELI · Léo/.test(await N(p, '#cGroupes')), 'compte ajouté avec une nouvelle personne');
    await p.click('[data-cpt=m]'); await pause(p); await p.click('[data-ca=modif]'); await p.selectOption('#caTit', {label: 'Ève'}); await p.click('[data-ca=modifOk]'); await pause(p); v(/Placements · Ève/.test(await N(p, '#cDetail .lab')), 'titulaire modifiable dans la fiche du compte');
    await p.click('[data-ca=modif]'); await p.selectOption('#caType', 'epargne'); v(!await p.isVisible('#caTit'), 'autre type : titulaire caché'); await p.click('[data-ca=modifOk]'); await pause(p); v((await cpts(p)).find(c => c.id === 'm').tit === '', 'autre type : titulaire retiré');
    await aller(p, 'rapports'); await p.click('#rrType [data-v=annee]'); await pause(p); v(/Cotisations CELI · Marc1 000 \$.*Cotisations CELI · Ève7 500 \$/.test(await N(p, '#rrApercu')), 'rapport : cotisations par personne', (await N(p, '#rrApercu')).slice(-500));
    await p.context().close();
  }
  console.log('-- nouvelle année et anciens droits');
  const pers = (id, nom, droits) => ({id, nom, droits}), tit = (l, t) => l.map(c => t[c.id] ? {...c, tit: t[c.id]} : c);
  // le cas de Marc : droits inscrits avec la 1.29.0, comptes ouverts avec un solde, aucune cotisation depuis
  const deux = [cpt('c', 'CELI RBC', 'celi', 659036), cpt('e', 'CELIAPP', 'celiapp', 1000000)], docs = {comptes: {items: tit(deux, {c: 'p1', e: 'p1'})}, placements: {personnes: [pers('p1', 'Marc', {an: 2026, celi: 5150000, celiapp: 1600000})]}};
  const vide = ops.splice(0);
  let p = await ouvrir(390, docs), g = await groupes(p, 3);
  if (process.env.PHOTO) { await p.locator('#pReg').screenshot({path: `${process.env.PHOTO}-2026.png`, style: '#toast,header,.fab,[id^=fab]{visibility:hidden!important}'}); await p.click('.regc:nth-of-type(3) [data-pdr]'); await p.locator('#pDroitsD').screenshot({path: `${process.env.PHOTO}-droits.png`, style: '#toast,header,.fab,[id^=fab]{visibility:hidden!important}'}); }
  v(/Droit de cotisation \(total en 2026\) : 16 000 \$Déjà cotisé : 10 000 \$ \(63 %\).*Reste 6 000 \$ à cotiser/.test(g[0]) && !/Nouveaux droits/.test(g[0]) && /Reste 44 909,64 \$/.test((await groupes(p, 1))[0]), 'CELIAPP à 10 000 sur 16 000 : reste 6 000', g); await p.context().close();
  p = await ouvrir(390, docs, '2027-01-02');
  if (process.env.PHOTO) await p.locator('#pReg').screenshot({path: `${process.env.PHOTO}-2027.png`, style: '#toast,header,.fab,[id^=fab]{visibility:hidden!important}'});
  v(await p.inputValue('#nd-celiapp-p1') === '8000' && await p.inputValue('#nd-celi-p1') === '7500', '2027 : nouveaux droits proposés');
  await p.click('[data-ndr=celiapp]'); await pause(p); g = await groupes(p, 3);
  v(/total en 2027\) : 24 000 \$.*Reste 14 000 \$/.test(g[0]) && !/Nouveaux droits/.test(g[0]) && /Nouveaux droits/.test((await groupes(p, 1))[0]), 'ajoutés au total, le CELI attend toujours', g);
  await p.click('#tUndo'); await pause(p); v(/total en 2026\) : 16 000 \$.*Nouveaux droits/.test((await groupes(p, 3))[0]), 'Annuler retire l\'ajout');
  await p.fill('#nd-celi-p1', 'abc'); await p.click('[data-ndr=celi]'); await pause(p); v(!(await plc(p)).personnes[0].cot?.celi?.tot || (await plc(p)).personnes[0].cot.celi.tot === 5150000, 'montant invalide refusé'); await p.context().close();
  p = await ouvrir(390, {...docs, placements: {personnes: [pers('p1', 'Marc', {an: 2026, celiapp: 2600000})]}}, '2027-01-02');
  v(await p.inputValue('#nd-celiapp-p1') === '0', 'CELIAPP : au plus 8 000 $ de droits reportés', await p.inputValue('#nd-celiapp-p1')); await p.context().close();
  // retraits, virement entre ses comptes, opération d'avant le solde de départ
  const o = (id, date, type, compte, vers, montant) => ({id, donnees: {type, cat: 'virement', montant, date, note: '', cree: date, compte, vers, cpt: 1}});
  ops.push(o('r1', '2026-03-01', 'vir', 'c', 'a', 100000), o('r2', '2026-04-01', 'vir', 'c', 'd', 50000), o('r3', '2025-12-01', 'epa', 'a', 'c', 77700), o('r4', '2026-05-01', 'epa', 'a', 'd', 20000));
  const trois = {comptes: {items: tit([cpt('a', 'Chèque', 'cheque', 0), cpt('c', 'CELI 1', 'celi', 500000), cpt('d', 'CELI 2', 'celi', 0)], {c: 'p1', d: 'p1'})}, placements: {personnes: [{id: 'p1', nom: 'Marc', cot: {celi: {tot: 1000000, an: 2026}}}]}};
  p = await ouvrir(390, trois); g = await groupes(p, 1); v(/^Marc.*: 10 000 \$Déjà cotisé : 5 200 \$.*Reste 4 800/.test(g[0]), 'virement entre ses CELI ignoré, retrait pas encore redonné', g); await p.context().close();
  p = await ouvrir(390, trois, '2027-01-02'); g = await groupes(p, 1); v(/Déjà cotisé : 4 200 \$/.test(g[0]), 'retrait du CELI redonné l\'année suivante', g); await p.context().close();
  ops.splice(0, ops.length, ...vide);
  // droits du budget inscrits avant la 1.29 : c'était le reste au 1er janvier
  p = await ouvrir(390, {comptes: {items}, placements: {droits: {celi: 2000000}, an: 2026}});
  v(/: 20 000 \$Déjà cotisé : 8 500 \$/.test(await N(p, '#pReg')) && await p.evaluate(() => document.getElementById('pdCeli').value) === '20000', 'droits déjà inscrits avant la 1.29 gardés', await N(p, '#pReg'));
  await p.click('#pTitD summary'); await p.fill('#pNouvP', 'Marc'); await p.click('#pAjP'); await pause(p); v(/^Sans titulaire.*Reste 11 500/.test((await groupes(p, 1))[0]) && (await plc(p)).droits.celi === 2000000, 'et pas perdus en ajoutant une personne', await groupes(p, 1));
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
