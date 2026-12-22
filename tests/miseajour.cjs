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
  const ouvrir = async () => { const p = await (await b.newContext()).newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; }); await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort()); return p; };
  const ver = p => p.textContent('.ver'), operations = p => p.evaluate(() => JSON.stringify(JSON.parse(localStorage['mon-budget-v1'] || '{}').tx || null));
  // Sans compte : l'opération inscrite dans l'ancienne version est encore là
  page = ancienne; const p = await ouvrir(); await p.goto(url); await p.waitForTimeout(500); const avant = await ver(p);
  await p.evaluate(() => { localStorage['mon-budget-v1'] = JSON.stringify({tx: {t1: {type: 'dep', montant: 4242, cat: 'epicerie', date: new Date().toISOString().slice(0, 10), note: 'Essai', cree: new Date().toISOString()}}}); });
  await p.reload(); await p.click('#auLocal'); await p.waitForTimeout(300); const o1 = await operations(p);
  page = actuelle; await p.reload(); await p.waitForTimeout(500); if (await p.isVisible('#auLocal')) await p.click('#auLocal'); await p.waitForTimeout(400);
  v(await ver(p) !== avant, `passe de ${avant} à ${await ver(p)}`);
  v(o1 && o1 === await operations(p), 'sans compte : les données sont intactes');
  await p.evaluate(() => { location.hash = 'mois'; }); await p.waitForTimeout(300);
  v(/42,42/.test(await p.textContent('#v-mois')), "sans compte : l'opération s'affiche encore");
  // Avec compte : la session reste ouverte et la connexion marche avec le même mot de passe
  // L'avis « Mettre à jour » mène à la nouvelle version, qui le confirme une seule fois
  const m = await ouvrir(); await m.setViewportSize({width: 390, height: 844}); page = ancienne; await m.goto(url); await m.click('#auLocal'); await m.waitForSelector('#maj:not([hidden])');
  page = actuelle; await m.click('#majGo'); await m.waitForSelector('#toast.on');
  const actu = JSON.parse(fs.readFileSync(path.join(RACINE, 'version.json'))).version;
  v((await m.textContent('#tMsg')).includes(actu), 'téléphone : le bouton « Mettre à jour » installe la version ' + actu); if (process.env.PHOTO) await m.screenshot({path: process.env.PHOTO});
  v(await m.textContent('#verNo') === actu, 'le numéro de version est dans les réglages');
  await m.reload(); await m.waitForTimeout(500); v(!await m.isVisible('#toast.on'), 'le message ne revient pas');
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
