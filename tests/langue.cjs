// Horizon en anglais : choix de la langue, traduction complète, montants, données intactes. Usage : node tests/langue.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const SOURCE = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
const PAGE = SOURCE.replace(/\}\s*<\/script>\s*<\/body>/, m => ';window.X=s=>eval(s);' + m);
const E = (p, f, a) => p.evaluate(([s, a]) => X('(' + s + ')')(a), [f.toString(), a]);
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace('from:()=>chaine()', 'from:t=>table(t)')
  .replace('const E=', `const garde=JSON.parse(sessionStorage.base||'null');window.B={operations:new Map(garde?garde[0]:(window.OPS||[]).map(o=>[o.id,{...o,supprime:false}])),documents:new Map(garde?garde[1]:Object.entries(window.DOCS||{}).map(([k,d])=>[k,{cle:k,donnees:d}]))};
const table=t=>{const T=B[t];if(!T)return chaine();const cle=r=>t==='documents'?r.cle:r.id;let id=null,maj=null;const q={select:()=>q,order:()=>q,range:()=>q,eq:(c,v)=>{if(c==='id')id=v;return q},update:o=>{maj=o;return q},upsert:async r=>{r=JSON.parse(JSON.stringify(r));T.set(cle(r),r);sessionStorage.base=JSON.stringify([[...B.operations],[...B.documents]]);return {error:null}},then:ok=>{if(maj&&T.has(id))Object.assign(T.get(id),maj);return ok({data:[...T.values()],error:null})}};return q};
const E=`);
// Tous les textes passés à tr() dans le code : '…', "…" et `…${}…` (valeurs remplacées par {0}, {1}…)
function textes() {
  const js = SOURCE.slice(SOURCE.lastIndexOf('<script>\n{')).replace(/^\/\*[^]*?\*\//gm, ''), l = [];
  const gabarit = i => { let k = '', n = 0; for (;; i++) { const c = js[i]; if (c === '\\') { k += c + js[++i]; } else if (c === '`') return [k, i]; else if (c === '$' && js[i + 1] === '{') { k += `{${n++}}`; i = saut(i + 2); } else k += c; } };
  const saut = i => { for (let p = 1; ; i++) { const c = js[i]; if (c === "'" || c === '"') { const f = c; while (js[++i] !== f) if (js[i] === '\\') i++; } else if (c === '`') i = gabarit(i + 1)[1]; else if (c === '{') p++; else if (c === '}' && !--p) return i; } };
  for (const m of js.matchAll(/\btr(?:\((['"])((?:\\.|(?!\1).)*)\1\)|`)/g)) l.push(new Function('return `' + (m[1] ? m[2] : gabarit(m.index + 3)[0]).replace(/\\?`/g, '\\`') + '`')());
  return [...new Set(l)];
}
const FR = /[àâçèêëîïôûùœÀÉÈ«»]|\b(le|la|les|des|une?|du|et|est|ce|cette|ton|ta|tes|tu|pour|dans|sur|avec|pas|mois|jours?|année|dépenses?|dettes?|aucune?|compte|montant|reste|choisis|touche|modifier|ajouter|supprimer|annuler|enregistrer|voir|par|ou|janvier|février|décembre)\b/i;
let rates = 0;
const v = (ok, t, d) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t + (ok || d === undefined ? '' : ' : ' + JSON.stringify(d).slice(0, 600))); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const op = (id, date, montant, cat, note, plus = {}) => ({id, donnees: {type: 'dep', cat, montant, date, note, cree: date, ...plus}});
  const ops = [...['09', '10', '11', '12'].flatMap(m => [op('n' + m, `2026-${m}-08`, m === '12' ? 2299 : 1999, 'abos', 'Netflix'), op('g' + m, `2026-${m}-12`, 4500, 'loisirs', 'Gym Alpha'), op('s' + m, `2026-${m}-01`, 300000, 'salaire', 'Pay', {type: 'rev'}), op('e' + m, `2026-${m}-02`, 20000, 'epargne', '', {type: 'epa', obj: 'o1', compte: 'k1', vers: 'k2', cpt: 1})]),
    op('x1', '2026-12-03', 61000, 'epicerie', 'Metro', {compte: 'k1', cpt: 1, tags: ['trip']}), op('x2', '2026-12-04', 8500, 'resto', 'Pizza'), op('x3', '2026-12-05', 40000, 'voy', 'Hotel'), op('x4', '2026-12-06', 45000, 'pd', 'Per diem', {type: 'rev'}), op('x5', '2025-12-06', 5000, 'resto', 'Pizza'), op('x6', '2026-12-07', 9000, 'sante', 'Dentist'),
    op('x7', '2026-12-09', 5000, 'virement', '', {type: 'vir', compte: 'k1', vers: 'k3', cpt: 1})];
  const cpt = (id, nom, type, genre, montant) => ({id, nom, type, genre, ajust: [{date: '2026-09-05', ts: '', montant}]});
  const cats = [['logement', 'Logement', 'dep', 120000], ['epicerie', 'Épicerie', 'dep', 60000], ['resto', 'Bouffe du midi', 'dep', 10000], ['abos', 'Abonnements', 'dep', 0], ['sante', 'Santé', 'dep', 20000], ['loisirs', 'Loisirs', 'dep', 0], ['voy', 'Trip', 'dep', 0, 1], ['salaire', 'Salaire', 'rev', 0], ['pd', 'Per diem', 'rev', 0, 1], ['epargne', 'Épargne', 'epa', 0]].map(([id, nom, type, plafond, h]) => ({id, nom, type, plafond, ...(h ? {hors: true} : {})}));
  const docs = {reglages: {cats}, comptes: {items: [cpt('k1', 'Alpha', 'cheque', 'actif', 150000), cpt('k2', 'Beta', 'celi', 'actif', 500000), cpt('k3', 'Gamma', 'carte', 'dette', 80000)]}, objectifs: {items: [{id: 'o1', nom: 'Trip', cible: 300000, date: '2027-06', depart: 10000}]},
    recurrents: {items: [{id: 'r1', type: 'dep', cat: 'abos', montant: 1999, note: 'Netflix', jour: 8, debut: '2026-09', ignores: []}, {id: 'r2', type: 'dep', cat: 'logement', montant: 250000, note: 'Rent', jour: 28, debut: '2026-12', ignores: [], compte: 'k1'}, {id: 'r3', type: 'vir', cat: 'virement', montant: 10000, note: '', jour: 20, debut: '2026-12', ignores: [], compte: 'k1', vers: 'k2'}]},
    annuelles: {items: [{id: 'a1', nom: 'Plates', montant: 24000, mois: 3}, {id: 'a2', nom: 'Gifts', montant: 50000, mois: 12}]}, placements: {droits: {celi: 700000}, an: 2026, epm: 30000, rend: 5},
    emprunts: {items: [{id: 'p1', nom: 'Car', type: 'auto', montant: 1800000, taux: 6.99, paiement: 35630, nb: 60, freq: 'mois', debut: '2026-10-15', cat: 'transport'}]}};
  const ouvrir = async (l, locale, avant = {}, connecte = true) => {
    const c = await b.newContext({locale, viewport: {width: l, height: 844}, timezoneId: 'America/Toronto', acceptDownloads: true, deviceScaleFactor: process.env.PHOTO ? 2 : 1}), p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); if (!process.env.PHOTO) await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([o, d, a, cn]) => { window.OPS = o; window.DOCS = d; if (!localStorage.faux) { localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: cn ? 'a@x.ca' : null}); Object.assign(localStorage, a); } }, [ops, docs, avant, connecte]);
    await p.goto(url); await p.waitForTimeout(600); return p;
  };
  const N = (p, s) => p.textContent(s).then(x => x.replace(/\s/g, ' ')), lang = p => p.evaluate(() => document.documentElement.lang);
  const recharge = p => p.waitForTimeout(900);

  console.log('-- choix de la langue');
  let p = await ouvrir(390, 'en-CA', {}, false);
  v(await lang(p) === 'en-CA' && /Sign in to Horizon/.test(await N(p, 'body')) && await p.isVisible('#auLg'), 'première visite, navigateur anglais : connexion en anglais');
  await p.click('#auLg'); await recharge(p); v(await lang(p) !== 'en-CA' && /Connexion à Horizon/.test(await N(p, '#auTitre')), 'l\'écran de connexion permet de revenir au français'); await p.context().close();
  p = await ouvrir(390, 'en-CA', {'boussole-theme': '{}'}); v(await lang(p) !== 'en-CA', 'appareil déjà utilisé : reste en français, même si le navigateur est en anglais'); await p.context().close();
  p = await ouvrir(390, 'fr-CA'); v(await lang(p) !== 'en-CA' && (await E(p, () => MANQUE.size)) === 0, 'navigateur français : en français');
  await p.evaluate(() => { location.hash = 'montants'; }); await p.waitForTimeout(200); await p.fill('#cp-epicerie', '650');
  await p.evaluate(() => { location.hash = 'categories'; }); await p.waitForTimeout(200); await p.click('[data-sp=langue]'); v(await p.getAttribute('#lgSeg [data-lg=fr]', 'aria-pressed') === 'true', 'Réglages, Langue : français coché');
  await p.click('#lgSeg [data-lg=en]'); await recharge(p); v(await lang(p) === 'en-CA' && await p.getAttribute('#lgSeg [data-lg=en]', 'aria-pressed') === 'true' && await p.isVisible('#lgSeg') && await p.isVisible('body'), 'English : la page revient au même endroit, en anglais');
  await p.reload(); await recharge(p); v(await lang(p) === 'en-CA', 'choix gardé au prochain démarrage');
  await p.evaluate(() => { location.hash = 'montants'; }); await p.waitForTimeout(200); v(await p.inputValue('#cp-epicerie') === '650', 'budget modifié mais pas enregistré : retrouvé après le changement');
  v(await p.inputValue('#cn-epicerie').catch(() => E(p, () => st.catsDraft?.find(c => c.id === 'epicerie').nom)) === 'Groceries' && (await E(p, () => nomCat('resto'))) === 'Bouffe du midi', 'catégories de départ traduites, celles renommées intactes');
  await p.click('#catSave'); await p.waitForTimeout(200); await E(p, () => changerLangue('fr')); await recharge(p);
  v(await lang(p) !== 'en-CA' && (await E(p, () => [nomCat('epicerie'), st.cats.find(c => c.id === 'epicerie').plafond, st.tx.size])).join() === 'Épicerie,65000,' + (ops.length - 1), 'retour en français : noms, budget et opérations intacts', await E(p, () => [nomCat('epicerie'), st.tx.size]));
  await p.context().close();

  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    p = await ouvrir(l, 'en-CA', {'boussole-langue': 'en'});
    const photo = async (n, plein) => { if (process.env.PHOTO) await p.screenshot({path: `${process.env.PHOTO}/${l}-${n}.png`, fullPage: !!plein}); };
    const reste = new Set(), large = [];
    const lire = async n => {
      const t = await p.evaluate(() => { const l = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, x => /^(SCRIPT|STYLE)$/.test(x.parentNode.tagName) || x.parentNode.closest('[lang=fr]') ? 2 : 1); while (w.nextNode()) l.push(w.currentNode.data); for (const e of document.body.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) l.push(e.getAttribute(a) || ''); return l.map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean); });
      for (const x of t) if (FR.test(x) && !/Montréal|Léa’s|^Rosé$|Bouffe du midi/.test(x)) reste.add(n + ' : ' + x);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) large.push(n);
    };
    const pages = await E(p, () => [...document.querySelectorAll('[id^="v-"]')].map(x => x.id.slice(2)));
    for (const h of pages) { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); await lire(h); if (!/assistant/.test(h)) await photo(h, h !== 'nouveautes'); }
    v(pages.length > 12, pages.length + ' pages parcourues');
    // formulaires et fiches
    const aller = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); };
    await aller('categories'); for (const s of await p.locator('#sousNav button:visible').all()) { await s.click(); await p.waitForTimeout(80); await lire('réglages'); } await p.click('[data-sp=langue]'); await photo('langue');
    await aller('comptes'); await p.locator('#v-comptes button:has-text("Alpha"), #v-comptes [data-cpt]').first().click(); await p.waitForTimeout(150); await lire('compte');
    await aller('recurrentes'); await p.click('#rcNouv'); await p.selectOption('#rcType', 'vir'); await p.click('#rcOk'); await lire('récurrente');
    await aller('emprunts'); await p.click('#emNouv'); await p.fill('#efNom', 'Bike'); await p.click('#efOk'); await lire('emprunt');
    await aller('rapports'); await p.click('#rrType [data-v=annee]'); await p.waitForTimeout(150); await lire('rapport de l\'année');
    await aller('mois'); await p.click('#lotBtn'); await p.waitForTimeout(100); await lire('plusieurs opérations'); await p.click('#lotFin'); await aller('accueil'); await aller('mois');
    // saisie
    await p.click('#fab'); await p.waitForTimeout(300); await lire('saisie'); await photo('saisie');
    await p.locator('#feuille button:has-text("Transfer"), dialog button:has-text("Transfer"), button:visible:has-text("Transfer")').last().click(); await p.waitForTimeout(100); await lire('virement');
    const nb = await E(p, () => [cents('1,250.00'), cents('1,250'), cents('42.5'), cents('$1,234.56'), cents('12'), $$(123456), $$(-500)]);
    v(nb.join('|') === '125000|125000|4250|123456|1200|$1,234.56|-$5', 'montants à l\'anglaise, en lecture et en saisie', nb);
    v((await E(p, () => dateFr('2026-12-03') + '|' + MOIS[11])).startsWith('December 3') || /Dec/.test(await E(p, () => dateFr('2026-12-03'))), 'dates en anglais', await E(p, () => dateFr('2026-12-03')));
    await p.keyboard.press('Escape');
    // exports
    await aller('annee'); let [d] = await Promise.all([p.waitForEvent('download'), p.click('#export')]); const csv = fs.readFileSync(await d.path(), 'utf8');
    v(/Date,/.test(csv.split('\n')[0]) && !FR.test(csv.split('\n')[0]) && /610\.00/.test(csv) && /Groceries/.test(csv), 'export CSV en anglais, lisible par Excel anglais', csv.slice(0, 200));
    await aller('rapports'); [d] = await Promise.all([p.waitForEvent('download'), p.click('#rrPdf')]); const pdf = fs.readFileSync(await d.path(), 'latin1');
    v(pdf.startsWith('%PDF') && /Groceries/.test(pdf) && !/Dépenses|Épargne|Page \d+ sur/.test(pdf), 'rapport PDF en anglais', d.suggestedFilename());
    v(!reste.size, 'aucun texte français dans les pages', [...reste]); v(!large.length, 'aucun débordement', large);
    const m = await E(p, () => [...MANQUE]); v(!m.length, 'aucune traduction manquante à l\'écran', m);
    if (l === 390) { const T = textes(); await E(p, T => T.forEach(t => trGabarit(t)), T); const m = await E(p, () => [...MANQUE]); v(T.length > 800 && !m.length, `les ${T.length} textes du code ont une traduction`, m); }
    v((await p.evaluate(() => B.operations.size)) === ops.length, 'aucune opération ajoutée ni perdue');
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
