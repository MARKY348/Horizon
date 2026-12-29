// Dépenses prévues : annuelles et variables, marquées payées. Usage : node tests/prevues.cjs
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
    await p.clock.install({time: new Date('2026-12-24T12:00:00-05:00')});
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
  const ops = [op('im', 36222, '2026-12-24'), op('ess', 6000, '2026-12-20', 'Essence')];
  const docs = {reglages: {cats}, comptes: {items: [cpt('c1', 'Chèque'), cpt('c2', 'Conjoint')]}, annuelles: {items: [{id: 'a1', nom: 'Immatriculation', montant: 36222, mois: 12}, {id: 'a2', nom: 'Assurance', montant: 60000, mois: 5}]}};
  const fin = p => N(p, '#accPrev'), base = (p, id) => p.evaluate(i => { const r = B.operations.get(i); return r && !r.supprime ? r.donnees : null; }, id), items = p => p.evaluate(() => B.documents.get('annuelles').donnees.items);
  const tient = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#pFeuille,#vrForm,.abl,.recl,.prevu')].every(e => e.scrollWidth <= e.clientWidth + 1));
  const attendre = p => p.waitForTimeout(150), defaire = async p => { await p.click('#tUndo'); await attendre(p); };
  await Promise.all([390, 1280].map(async l => {
    const p = await ouvrir(ops, docs, l), V = (ok, t) => v(ok, l + ' : ' + t);
    // Le cas de Marc : annuelle prévue et dépense déjà inscrite le même jour
    V(await fin(p) === '' && /362,22 \$ de dépenses prévues ce mois-ci, dont 362,22 \$ à payer/.test(await N(p, '#accPrvT')), 'avant : prévue, à part, sans toucher la prévision');
    await aller(p, 'mois'); V(/Immatriculation/.test(await N(p, '#recBox')) && !/Assurance/.test(await N(p, '#recBox')), 'page Mois : l\'annuelle du mois est à confirmer');
    await aller(p, 'calendrier'); V(await p.isVisible('#kSans [data-paye]') && await tient(p), 'calendrier : listée sans jour précis, avec « Payée »'); await photo(p, l + '-calendrier');
    await p.click('#kSans [data-paye]'); await attendre(p);
    V(await p.isChecked('#pListe [value=im]') && !await p.isVisible('#pM') && !await p.isVisible('#pSuiv') && await tient(p), 'la dépense de 362,22 $ déjà inscrite est proposée d\'office'); await photo(p, l + '-payee');
    await p.click('#pOk'); await attendre(p); V(/quel compte/.test(await N(p, '#pErr')) && !(await base(p, 'im')).prv, 'le compte est obligatoire');
    await p.selectOption('#pCpt', 'c2'); await p.click('#pOk'); await attendre(p);
    let t = await base(p, 'im'); V(t.prv === 'a1' && t.prvDe === '2026-12' && t.compte === 'c2' && t.cpt === 1 && t.montant === 36222 && await p.evaluate(() => B.operations.size) === 2, 'reliée, compte noté, rien ajouté en double');
    V(await E(p, () => soldeAu(st.cpts[1], auj())) === 100000 - 36222, 'le solde du compte baisse');
    await aller(p, 'accueil'); V(!/784/.test(await fin(p)) && await E(p, () => prevusMois(2026, 12).length) === 0 && await E(p, () => prevusMois(2027, 12).length) === 1, 'plus rien de prévu en décembre, mais prévue l\'an prochain');
    await aller(p, 'recurrentes'); V(/Payée pour 2026/.test(await N(p, '#annEdit')), 'Récurrentes : payée pour 2026');
    await aller(p, 'mois'); await p.click('#ops [data-id=im]'); await attendre(p); V(await p.inputValue('#fPrv') === 'a1|2026-12', 'la dépense montre ce qu\'elle paie');
    await p.fill('#fNote', 'SAAQ'); await p.click('#feuille [type=submit]'); await attendre(p); V((await base(p, 'im')).prv === 'a1', 'modifier la dépense garde le lien');
    await p.click('#ops [data-id=im]'); await p.click('#fSuppr'); await attendre(p); V(/Immatriculation/.test(await N(p, '#recBox')), 'supprimer la dépense : de nouveau à payer');
    await defaire(p); V(!/Immatriculation/.test(await N(p, '#recBox')), 'annuler la suppression : payée');
    // Variable
    await aller(p, 'recurrentes'); await p.click('#vrNouv'); await p.click('#vrOk'); V(/nom/.test(await N(p, '#vrErr')), 'variable : nom exigé');
    await p.fill('#vrNom', 'Entretien auto'); await p.fill('#vrM', '150'); await p.selectOption('#vrCat', 'transport'); await photo(p, l + '-formulaire'); V(await tient(p), 'formulaire : aucun débordement'); await p.click('#vrOk'); await attendre(p);
    V((await items(p)).length === 3 && /décembre 2026/.test(await N(p, '#vrListe')), 'variable ajoutée, annuelles intactes');
    V(await p.$$eval('#annEdit .ann', x => x.length) === 2 && await E(p, () => prevusMois(2026, 12).length) === 1, 'pas mélangée aux annuelles, prévue ce mois-ci');
    // modifier une annuelle ne perd ni la variable ni le reste
    await p.fill('#am-a2', '700'); await p.click('#annSave'); await attendre(p); V((await items(p)).length === 3 && (await items(p)).find(x => x.id === 'a2').montant === 70000, 'enregistrer les annuelles garde les variables');
    await p.click('#vrListe [data-paye]'); await attendre(p); await p.check('#pListe [value=""]'); await p.fill('#pM', '183,45'); await p.selectOption('#pCpt', 'c1'); await p.selectOption('#pSuiv', '2027-04'); await photo(p, l + '-variable'); V(await tient(p), 'fenêtre Payée : aucun débordement');
    await p.click('#pOk'); await attendre(p); t = await p.evaluate(() => [...B.operations.values()].map(r => r.donnees).find(x => x.montant === 18345));
    V(t && t.compte === 'c1' && t.cat === 'transport' && t.prvDe === '2026-12' && t.date === '2026-12-24', 'vrai montant ajouté aux dépenses, avec le compte');
    V(/avril 2027/.test(await N(p, '#vrListe')) && /183,45/.test(await N(p, '#vrListe')) && await E(p, () => prevusMois(2027, 4).length) === 1, 'prochaine fois : avril 2027, dernier montant affiché'); await p.locator('#vrListe').scrollIntoViewIfNeeded(); await photo(p, l + '-liste');
    await defaire(p); V(/décembre 2026/.test(await N(p, '#vrListe')) && !await p.evaluate(() => [...B.operations.values()].some(r => !r.supprime && r.donnees.montant === 18345)), 'annuler : tout revient');
    // relier dès la saisie
    await aller(p, 'accueil'); await p.click('#fab'); await attendre(p); await p.selectOption('#fPrv', {index: 1}); V(await p.inputValue('#montant') === '150' && await p.isVisible('#fPrv'), 'saisie : montant prévu proposé'); await photo(p, l + '-saisie');
    await p.click('#feuille [type=submit]'); await attendre(p); V(await E(p, () => prevusMois(2026, 12).length) === 0 && /à choisir/.test(await N(p, '#vrListe').catch(() => '')) === false, 'saisie : la prévue est réglée');
    await aller(p, 'recurrentes'); V(/Prochaine fois à choisir/.test(await N(p, '#vrListe')), 'variable sans intervalle : prochaine fois à choisir');
    // sauter, retirer
    await p.click('[data-vmod]'); await p.selectOption('#vrProch', '2026-12').catch(() => {}); await p.selectOption('#vrProch', '2027-01'); await p.selectOption('#vrTous', '3'); await p.click('#vrOk'); await attendre(p);
    V(await E(p, () => [1, 2, 4, 7].map(m => prevusMois(2027, m).length).join()) === '1,0,1,1', 'intervalle de 3 mois : janvier, avril, juillet');
    await p.click('[data-vdel]'); await attendre(p); V((await items(p)).length === 2, 'retirer'); await defaire(p); V((await items(p)).length === 3, 'annuler le retrait');
    await p.context().close();
  }));
  // Mois dépassé, autre année, sans compte, échec
  const va = {id: 'v1', nom: 'Vétérinaire', montant: 9000, cat: 'transport', tous: 0, prevus: ['2026-10']};
  let p = await ouvrir([op('z', 5000, '2025-12-30', 'x', {prv: 'v2', prvDe: '2026-01'})], {reglages: {cats}, annuelles: {items: [va, {...va, id: 'v2', nom: 'Mazout', prevus: ['2026-01']}, {id: 'a3', nom: 'Cadeaux', montant: 1000, mois: 12}]}});
  v(await E(p, () => prevusMois(2026, 12).map(x => x.note).join()) === 'Vétérinaire,Cadeaux', 'variable d\'octobre jamais payée : en attente ; payée l\'an dernier : réglée');
  await aller(p, 'mois'); v(/en attente depuis octobre 2026/.test(await N(p, '#recBox')), 'le mois manqué est indiqué');
  await p.click('[data-saute^="a3"]'); await attendre(p); v(!/Cadeaux/.test(await N(p, '#recBox')), 'pas cette année'); await defaire(p); v(/Cadeaux/.test(await N(p, '#recBox')), 'annuler');
  await p.click('#recBox [data-paye^="v1"]'); await attendre(p); v(!await p.isVisible('#pCpt') && await p.isVisible('#pSansCpt'), 'aucun compte dans Horizon : on l\'explique, sans bloquer');
  await p.evaluate(() => { window.REFUS = true; }); await p.click('#pOk'); await attendre(p); v(/Échec/.test(await N(p, '#pErr')) && await p.isVisible('#pFeuille'), 'refus de la base : message, la fenêtre reste');
  await p.evaluate(() => { window.REFUS = false; }); await p.click('#pOk'); await attendre(p); v(!/Vétérinaire/.test(await N(p, '#recBox')), 'réessai : payée');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
