// Passe d'une ancienne version à la version actuelle, dans le même navigateur. Usage : node tests/miseajour.cjs <réf. git de l'ancienne version>
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const {execFileSync} = require('child_process');
const RACINE = path.join(__dirname, '..');
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1];
const ancienne = execFileSync('git', ['show', `${process.argv[2] || 'origin/main'}:index.html`], {cwd: RACINE, maxBuffer: 1e8});
const actuelle = fs.readFileSync(path.join(RACINE, 'index.html'));
let page = ancienne, rates = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { const f = q.url.split('?')[0]; if (f === '/') { r.writeHead(200, {'content-type': 'text/html'}); return r.end(page); } if (f === '/version.json') { r.writeHead(200); return r.end(fs.readFileSync(path.join(RACINE, 'version.json'))); } r.writeHead(404); r.end(); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const ouvrir = async () => { const p = await (await b.newContext({locale: 'fr-CA'})).newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; }); await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort()); return p; };
  const ver = p => p.textContent('.ver'), operations = p => p.evaluate(() => JSON.stringify(JSON.parse(localStorage['mon-budget-v1'] || '{}').tx || null));
  // Données saisies sans compte dans une ancienne version : gardées, puis proposées après la connexion
  const p = await ouvrir(); await p.setViewportSize({width: 390, height: 844}); await p.goto(url); await p.waitForTimeout(500); const avant = await ver(p);
  await p.evaluate(() => { localStorage['mon-budget-v1'] = JSON.stringify({tx: {t1: {type: 'dep', montant: 4242, cat: 'epicerie', date: new Date().toISOString().slice(0, 10), note: 'Essai', cree: new Date().toISOString()}}}); localStorage['boussole-sans-compte'] = '1'; localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: null}); });
  await p.reload(); await p.waitForTimeout(400); const o1 = await operations(p);
  await p.waitForSelector('#maj:not([hidden])', {state: 'attached'});
  page = actuelle; await p.evaluate(() => document.getElementById('majGo').click()); await p.waitForSelector('#toast.on');
  const actu = JSON.parse(fs.readFileSync(path.join(RACINE, 'version.json'))).version;
  v(await ver(p) !== avant && (await p.textContent('#tMsg')).includes(actu), `« Mettre à jour » passe de ${avant} à ${await ver(p)}`);
  v(await p.isVisible('#auth') && await p.isVisible('#auIci'), 'données sans compte : la connexion est demandée et le dit');
  v(o1 !== 'null' && o1 === await operations(p), 'données sans compte : intactes'); await p.waitForTimeout(400); if (process.env.PHOTO) await p.screenshot({path: process.env.PHOTO});
  await p.fill('#auMail', 'a@x.ca'); await p.fill('#auMdp', 'motdepasse1'); await p.click('#auGo'); await p.waitForTimeout(800);
  v(o1 === await operations(p) && await p.isVisible('#locGo'), "données sans compte : proposées sur l'accueil après la connexion"); if (process.env.PHOTO2) await p.screenshot({path: process.env.PHOTO2});
  v(await p.textContent('#verNo') === actu, 'le numéro de version est dans les réglages');
  await p.reload(); await p.waitForTimeout(500); v(!await p.isVisible('#toast.on'), 'le message de mise à jour ne revient pas');
  // Avec compte : la session reste ouverte et la connexion marche avec le même mot de passe
  page = ancienne; const q = await ouvrir(); await q.goto(url); await q.evaluate(() => { localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: null}); }); await q.reload(); await q.waitForTimeout(400);
  await q.fill('#auMail', 'a@x.ca'); await q.fill('#auMdp', 'motdepasse1'); await q.click('#auGo'); await q.waitForTimeout(400);
  page = actuelle; await q.reload(); await q.waitForTimeout(600);
  v(!await q.isVisible('#auth') && await q.textContent('#sbMail') === 'a@x.ca', 'avec compte : reste connecté après la mise à jour');
  await q.evaluate(() => { const o = JSON.parse(localStorage.faux); o.s = null; localStorage.faux = JSON.stringify(o); }); await q.reload(); await q.waitForTimeout(400);
  await q.fill('#auMail', 'a@x.ca'); await q.fill('#auMdp', 'motdepasse1'); await q.click('#auGo'); await q.waitForTimeout(400);
  v(!await q.isVisible('#auth'), 'avec compte : se reconnecte avec le même mot de passe');
  const n = await ouvrir(); await n.goto(url); await n.waitForTimeout(500);
  v(!await n.isVisible('#toast.on'), 'première visite : aucun message de mise à jour');
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})();
