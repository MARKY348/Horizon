// Menu ☰ : sections réductibles et favoris gardés dans le compte. Usage : node tests/menu-favoris.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const PAGE = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
// Fausse connexion dont le compte garde ses métadonnées (localStorage.meta) ; window.HORS = pas de réseau
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace(/updateUser:async[^\n]*\n/, `getUser:async()=>{if(window.HORS)return E('fetch');const o=lire();return {data:{user:{id:'id-'+o.s,email:o.s,user_metadata:JSON.parse(localStorage.meta||'{}')}},error:null}},
updateUser:async a=>{appels.push(['updateUser',a]);if(window.HORS)return E('fetch');localStorage.meta=JSON.stringify({...JSON.parse(localStorage.meta||'{}'),...a.data});return {data:{user:{}},error:null}},\n`);
let rates = 0;
const v = (ok, t, d) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t + (ok || d === undefined ? '' : ' : ' + JSON.stringify(d))); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(q.url.startsWith('/version.json') ? fs.readFileSync(path.join(RACINE, 'version.json')) : PAGE); }).listen(0);
  const b = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const ouvrir = async (l, avant = {}) => {
    const p = await (await b.newContext({locale: 'fr-CA', viewport: {width: l, height: 844}, deviceScaleFactor: process.env.PHOTO ? 2 : 1, timezoneId: 'America/Toronto'})).newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
    await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); if (!process.env.PHOTO) await p.route(/googleapis|gstatic/, r => r.abort());
    await p.addInitScript(a => { if (sessionStorage.HORS) window.HORS = true; if (!localStorage.faux) Object.assign(localStorage, {faux: JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}), 'boussole-theme': JSON.stringify({mode: 'dark', acc: 'rose', fond: 'lavande'})}, a); }, avant);
    await p.goto(url); await p.waitForTimeout(500); return p;
  };
  const favs = p => p.$$eval('#mFav [data-fv]', l => l.map(a => a.dataset.fv).join()), meta = p => p.evaluate(() => (JSON.parse(localStorage.meta || '{}').favoris || []).join());
  const tient = p => p.evaluate(() => { const m = document.getElementById('menu'); return m.scrollWidth <= m.clientWidth && document.documentElement.scrollWidth <= innerWidth && [...m.querySelectorAll('.fvs,.mg')].every(e => e.scrollWidth <= e.clientWidth); });
  const photo = async (p, n) => { if (process.env.PHOTO) await p.screenshot({path: `${process.env.PHOTO}-${n}.png`, style: '#toast{visibility:hidden}'}); };
  const ouvreMenu = async p => { if (!await p.isVisible('#menu')) await p.click('#menuBtn'); await p.waitForTimeout(250); };
  for (const l of [390, 1280]) {
    console.log('-- largeur ' + l);
    const p = await ouvrir(l); await ouvreMenu(p);
    v(await p.$$eval('#menu [data-sec]', x => x.every(e => e.getAttribute('aria-expanded') === 'true')) && await p.isVisible('#n-nouveautes') && !await p.$('#menu [data-esp],[data-sec=budget]') && await p.isVisible('#espSel') && await p.$$eval('#espSel option', x => x.at(-1).value) === '__gerer' && await p.$$eval('#menu .ms a', x => x.length) === 14, 'au départ : tout est ouvert, les 14 pages en section sont là, le budget se choisit seulement en haut');
    v(await p.evaluate(() => [...document.getElementById('menu').children].slice(0, 2).map(e => e.id).join()) === 'n-accueil,mFav' && await p.getAttribute('#n-accueil', 'aria-current') === 'page' && /Choisir mes favoris/.test(await p.textContent('#mFav')), 'Accueil tout en haut, puis les favoris');
    v(await p.textContent('#ms-horizon a:last-child b') === 'Gérer mes budgets' && await p.evaluate(() => document.getElementById('menu').lastElementChild.id) === 'ms-horizon', 'Gérer mes budgets tout en bas');
    await photo(p, l + '-depart');
    await p.click('[data-sec=bilans]'); await p.click('[data-sec=quotidien]');
    v(!await p.isVisible('#n-annee') && !await p.isVisible('#n-mois') && await p.isVisible('#n-epargne') && await p.isVisible('#menu'), 'toucher un titre réduit seulement sa section, le menu reste ouvert');
    v(await p.evaluate(() => { location.hash = 'mois'; }) === undefined && await p.waitForTimeout(200) === undefined && await p.textContent('[data-sec=quotidien] em') === 'Mois' && await p.textContent('[data-sec=bilans] em') === '', 'une section réduite dit la page ouverte');
    await p.reload(); await p.waitForTimeout(500); await ouvreMenu(p);
    v(!await p.isVisible('#n-annee') && await p.isVisible('#n-accueil') && await p.isVisible('#n-epargne'), 'gardé après un rechargement');
    await p.focus('[data-sec=bilans]'); await p.keyboard.press('Enter'); v(await p.isVisible('#n-annee'), 'clavier : Entrée rouvre');
    await p.click('[data-fed]'); v(!await p.isVisible('#n-annee') && await p.$$eval('#mFav [data-fs]', x => x.length) === 14, 'choix : toutes les pages, même celles des sections réduites');
    for (const id of ['comptes', 'mois', 'budgets']) await p.click(`[data-fs=${id}]`);
    v(await p.evaluate(() => document.activeElement.dataset.fs) === 'budgets', 'le focus suit la page choisie');
    await p.click('[data-fu=mois]'); await tient(p).then(x => v(x, 'choix : aucun débordement')); await photo(p, l + '-choix');
    v(await p.isDisabled('[data-fu=mois]') && await p.isDisabled('[data-fd=budgets]'), 'premier et dernier : flèches désactivées');
    await p.click('[data-fin]'); v(await favs(p) === 'mois,comptes,budgets' && await tient(p), 'favoris dans l\'ordre choisi', await favs(p));
    await p.waitForTimeout(700); v(await meta(p) === 'mois,comptes,budgets' && await p.evaluate(() => appels.filter(a => a[0] === 'updateUser').length) === 1, 'envoyés au compte en une seule fois');
    if (process.env.PHOTO) { for (const k of ['bilans', 'avenir', 'horizon']) await p.click(`[data-sec=${k}]`); await photo(p, l + '-favoris'); }
    await p.click('[data-fv=comptes]'); await p.waitForTimeout(250);
    v(await p.evaluate(() => location.hash) === '#comptes' && await p.isVisible('#v-comptes') && await p.isVisible('#menu') === (l > 900), 'un favori ouvre sa page' + (l > 900 ? '' : ' et ferme le menu'));
    await ouvreMenu(p); v(await p.getAttribute('[data-fv=comptes]', 'aria-current') === 'page' && await p.getAttribute('[data-fv=mois]', 'aria-current') === null, 'la page ouverte est en évidence dans les favoris');
    await p.evaluate(() => { document.getElementById('menu').scrollTop = 900; }); await p.click('#menuBtn'); await p.click('#menuBtn'); v(await p.evaluate(() => document.getElementById('menu').scrollTop) === 0, 'le menu se rouvre en haut');
    await p.context().close();
  }
  console.log('-- compte et réseau');
  let p = await ouvrir(390, {meta: JSON.stringify({nom: 'A', favoris: ['epargne', 'accueil', 'inconnue', 'mois', 'mois']})}); await ouvreMenu(p);
  v(await favs(p) === 'epargne,mois', 'nouvel appareil : favoris du compte, sans page inconnue ni double', await favs(p));
  await p.evaluate(() => { localStorage.meta = JSON.stringify({nom: 'A', favoris: ['annee']}); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(200);
  v(await favs(p) === 'annee', 'changés sur un autre appareil : suivis au retour dans l\'appli', await favs(p));
  await p.evaluate(() => { window.HORS = true; sessionStorage.HORS = 1; }); await p.click('[data-fed]'); await p.click('[data-fs=rapports]'); await p.waitForTimeout(700);
  await p.reload(); await p.waitForTimeout(500); await ouvreMenu(p); v(await favs(p) === 'annee,rapports' && await meta(p) === 'annee', 'sans réseau : le choix reste sur l\'appareil', await favs(p));
  await p.evaluate(() => { window.HORS = false; delete sessionStorage.HORS; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(200);
  v(await meta(p) === 'annee,rapports' && await p.evaluate(() => JSON.parse(localStorage.meta).nom) === 'A', 'réseau revenu : envoyé au compte, le reste du compte intact');
  await p.click('[data-fed]'); await p.click('[data-fs=annee]'); await p.click('[data-fs=rapports]'); await p.click('[data-fin]'); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(500); await ouvreMenu(p);
  v(await favs(p) === '' && await p.isVisible('.fvide') && await meta(p) === '', 'tout retirer reste retiré');
  await p.click('[data-fed]'); await p.mouse.click(380, 600); await p.waitForTimeout(100); await ouvreMenu(p); v(await p.isVisible('.fvide') && await p.isVisible('#n-mois'), 'toucher à côté pendant le choix : le menu se rouvre normalement'); await p.context().close();
  p = await ouvrir(320, {'boussole-langue': 'en', 'boussole-version': JSON.parse(fs.readFileSync(path.join(RACINE, 'version.json'))).version}); await ouvreMenu(p); v(/Choose my favourites/.test(await p.textContent('#mFav')) && /Day to day/.test(await p.textContent('[data-sec=quotidien]')) && await tient(p), 'anglais, petit écran (320)');
  await p.click('[data-fed]'); await p.click('[data-fs=nouveautes]'); await p.click('[data-fs=recurrentes]'); v(/Tap a page/.test(await p.textContent('#mFav')) && await p.getAttribute('[data-fu=recurrentes]', 'aria-label') === 'Move Recurring up' && await tient(p), 'choix en anglais', await p.getAttribute('[data-fu=recurrentes]', 'aria-label'));
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
