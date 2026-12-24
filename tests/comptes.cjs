// Page Comptes : comptes regroupés par famille, avec total et repli. Usage : node tests/comptes.cjs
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
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const ouvrir = async (items, l, theme) => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: process.env.PHOTO ? 2 : 1, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(([d, t]) => { window.DOCS = d; if (t) localStorage['boussole-theme'] = JSON.stringify(t); localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }, [{comptes: {items}}, theme]);
    await p.goto(url + '#comptes'); await p.waitForTimeout(500); return p;
  };
  const cpt = (id, nom, type, montant, genre = 'actif') => ({id, nom, type, genre, ajust: [{date: '2026-01-01', ts: '', montant}]});
  const items = [cpt('a', 'Chèque A', 'cheque', 82173), cpt('b', 'Chèque B', 'cheque', 815672), cpt('c', 'CELI A', 'celi', 659036), cpt('d', 'Chèque C', 'cheque', 433983), cpt('e', 'CELIAPP', 'celiapp', 1000000), cpt('f', 'Chèque D', 'cheque', 25000), cpt('g', 'Épargne D', 'epargne', 50000), cpt('h', 'Visa A', 'credit', 130504, 'dette')];
  const familles = p => p.$$eval('#cGroupes .cptg', l => l.map(g => [g.querySelector('.cptgt b').textContent, g.querySelector('.cptgt em').textContent, g.querySelector('.cptgt .amt').textContent.replace(/\s/g, ' '), [...g.querySelectorAll('.cptl')].map(x => x.dataset.cpt).join('')].join(' | ')));
  const large = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(items, l, {mode: 'dark', acc: 'rose', fond: 'lavande'});
    const f = await familles(p);
    v(JSON.stringify(f) === JSON.stringify(['Chèques | 4 comptes | 13 568,28 $ | abdf', 'Épargne | 1 compte | 500 $ | g', 'Placements | 2 comptes | 16 590,36 $ | ce', 'Cartes de crédit | 1 compte | 1 305,04 $ | h']), 'chaque compte dans sa famille, avec le bon total ' + JSON.stringify(f));
    v(await p.$$eval('.cptl .txt em', x => x.map(y => y.textContent).join()) === 'CELI', 'le type est écrit seulement quand il ajoute quelque chose');
    v(await large(p), 'aucun débordement');
    if (process.env.PHOTO) await p.screenshot({path: `${process.env.PHOTO}-${l}.png`, fullPage: true, style: '#toast,.fab{visibility:hidden}'});
    await p.click('[data-fam=placements]');
    v(!await p.isVisible('[data-cpt=c]') && await p.isVisible('[data-cpt=a]') && /16/.test(await p.textContent('[data-fam=placements] .amt')), 'une famille repliée garde son total visible');
    await p.reload(); await p.waitForTimeout(500);
    v(!await p.isVisible('[data-cpt=c]') && await p.isVisible('[data-cpt=g]'), 'le repli est gardé après un rechargement');
    await p.focus('[data-fam=placements]'); await p.keyboard.press('Enter');
    v(await p.isVisible('[data-cpt=c]') && await p.evaluate(() => document.activeElement.dataset.fam) === 'placements', 'clavier : Entrée rouvre, le focus reste');
    await p.click('[data-cpt=c]'); await p.waitForTimeout(200); v(await p.isVisible('#cDetail') && /CELI A/.test(await p.textContent('#cDetail')), 'toucher un compte ouvre son détail');
    await p.click('#cDetail .retour'); await p.waitForTimeout(200);
    await p.click('#cNouv'); await p.fill('#cfNom', 'Prêt auto'); await p.selectOption('#cfType', 'pret'); await p.fill('#cfSolde', '1000'); await p.click('#cfOk'); await p.waitForTimeout(200);
    v((await familles(p)).at(-1).startsWith('Prêts et dettes | 1 compte | 1 000 $'), 'un nouveau compte crée sa famille');
    await p.close();
  }
  console.log('-- cas limites');
  // Tous les types, un vieux compte sans type, un nom et des montants longs
  const types = ['comptant', 'epargne', 'reer', 'placement', 'bien', 'autreA', 'marge', 'hypo', 'autreD'];
  const dettes = ['marge', 'hypo', 'autreD'];
  const q = await ouvrir([...types.map((t, i) => cpt('t' + i, 'Un nom de compte vraiment très long ' + i, t, 23456789, dettes.includes(t) ? 'dette' : 'actif')), {id: 'vieux', nom: 'Vieux', genre: 'dette', soldes: {'2026-01': 5000}}], 320);
  v(await q.$$eval('.cptl', x => x.length) === 10, 'aucun compte oublié, même sans type connu');
  v(await large(q) && await q.$$eval('.cptgt', x => x.every(y => { const t = y.querySelector('.txt b').getBoundingClientRect(), m = y.querySelector('.amt').getBoundingClientRect(); return y.scrollWidth <= y.clientWidth && (t.right <= m.left || t.bottom <= m.top); })), 'petit écran (320), gros montants : aucun débordement');
  if (process.env.PHOTO) await q.screenshot({path: `${process.env.PHOTO}-320.png`, fullPage: true});
  const n = await ouvrir([], 390); v(/Aucun compte/.test(await n.textContent('#cGroupes')), 'sans compte : message clair');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
