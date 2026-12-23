// Mois affiché et bloc de l'année sur l'accueil. Usage : node tests/mois-accueil.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1]
  .replace('from:()=>chaine()', "from:t=>t==='operations'&&window.OPS?lignes(window.OPS):chaine()")
  .replace('const E=', "const lignes=l=>{const p=new Proxy(function(){},{get:(_,k)=>k==='then'?(ok=>ok({data:l,error:null})):()=>p,apply:()=>p});return p};const E=");
let rates = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, {'content-type': 'text/html'}); r.end(fs.readFileSync(path.join(RACINE, q.url.startsWith('/version.json') ? 'version.json' : 'index.html'))); }).listen(0);
  const b = await chromium.launch(), p = await (await b.newContext({locale: 'fr-CA', viewport: {width: 390, height: 844}, timezoneId: 'America/Toronto'})).newPage();
  p.setDefaultTimeout(5000);
  p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
  await p.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
  await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX}));
  await p.route(/googleapis|gstatic/, r => r.abort());
  const T = s => p.textContent(s), pause = () => p.waitForTimeout(250);
  const aller = async h => { await p.evaluate(x => { location.hash = x; }, h); await pause(); };
  const photo = n => process.env.PHOTO ? p.screenshot({path: `${process.env.PHOTO}-${n}.png`}) : null;
  await p.addInitScript(() => { localStorage.faux = localStorage.faux || JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); });
  await p.goto(`http://localhost:${srv.address().port}/`); await pause(); await pause();
  v(await T('#accNom') === 'décembre 2026' && !await p.isVisible('#accActuel'), "l'accueil s'ouvre sur le mois actuel");
  await photo(1);
  await p.click('#accPrec');
  v(await T('#accNom') === 'novembre 2026' && await T('#accLab') === 'Disponible en novembre', 'flèche : mois précédent');
  await photo(2);
  await aller('mois');
  v(await T('#mNom') === 'novembre 2026', "la page Mois s'ouvre sur le mois choisi à l'accueil");
  await p.click('#mPrec'); await aller('accueil');
  v(await T('#accNom') === 'décembre 2026', "retour à l'accueil : mois actuel");
  await p.click('#accSuiv');
  v(await T('#accNom') === 'janvier 2027', "flèche : passe à l'année suivante");
  await p.click('#accActuel');
  v(await T('#accNom') === 'décembre 2026' && !await p.isVisible('#accActuel'), '« Mois actuel » ramène au mois actuel');
  await p.click('#fab'); await p.evaluate(() => { document.getElementById('montant').value = '12,50'; });
  await p.click('#fCats button'); await p.fill('#fDate', '2026-11-05');
  await p.evaluate(() => document.getElementById('feuille').requestSubmit()); await pause();
  v(await T('#accNom') === 'décembre 2026' && /en novembre 2026/.test(await T('#tMsg')), "opération d'un autre mois : l'accueil ne bouge pas et le message le dit");
  await p.clock.setSystemTime(new Date('2027-01-01T09:00:00-05:00'));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause();
  v(await T('#accNom') === 'janvier 2027', 'appli restée ouverte : suit le changement de mois');
  // Bloc de l'année : août à décembre, avec un mois déficitaire
  const q = await p.context().newPage(); q.setDefaultTimeout(5000); q.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
  await q.clock.install({time: new Date('2026-12-22T12:00:00-05:00')});
  await q.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await q.route(/googleapis|gstatic/, r => r.abort());
  await q.addInitScript(() => { window.OPS = [[8, 4200, 3100], [9, 4200, 3900], [10, 4200, 5150], [11, 4350, 3000], [12, 4350, 1525.23]].flatMap(([m, rev, dep]) => [['rev', 'salaire', rev], ['dep', 'epicerie', dep]].map(([type, cat, x]) => ({id: type + m, donnees: {type, cat, montant: Math.round(x * 100), date: `2026-${String(m).padStart(2, '0')}-02`, note: '', cree: '2026-01-01'}}))); });
  await q.goto(`http://localhost:${srv.address().port}/`); await q.waitForSelector('#accCourbe svg'); await q.waitForTimeout(300);
  const N = s => q.textContent(s).then(x => x.replace(/\s/g, ' '));
  v(await q.locator('#accCourbe circle').count() === 5, "courbe : un point par mois, du premier mois inscrit au mois actuel");
  v(/4 624,77/.test(await N('.anChif div')), "total gardé dans l'année (" + await N('.anChif div') + ')');
  for (const [n, l] of [['tel', 390], ['ordi', 1200]]) {
    await q.setViewportSize({width: l, height: 900}); await q.waitForTimeout(300);
    v(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#cAn svg')].every(x => x.getBoundingClientRect().right <= document.getElementById('cAn').getBoundingClientRect().right)), `rien ne déborde à ${l} px`);
    if (process.env.PHOTO) await q.locator('#cAn').screenshot({path: `${process.env.PHOTO}-an-${n}.png`});
  }
  await q.click('#accBar [data-m="10"]');
  v(await q.textContent('#accNom') === 'octobre 2026' && /950 \$ de plus que tes revenus/.test(await N('.anMois')), 'toucher octobre affiche octobre');
  await q.focus('#accCourbe [data-m="9"]'); await q.keyboard.press('Enter');
  v(await q.textContent('#accNom') === 'septembre 2026' && await q.evaluate(() => document.activeElement.dataset.m === '9'), 'au clavier aussi');
  await q.evaluate(() => { location.hash = 'annee'; }); await q.waitForSelector('#aMois svg');
  v(await q.locator('#aMois rect').count() === 24 && !await q.locator('#aMois [data-m]').count(), 'page Année : graphique inchangé');
  await p.setViewportSize({width: 1200, height: 800}); await p.click('#accPrec'); await photo(3);
  await b.close(); srv.close(); console.log(rates ? `${rates} échec(s)` : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
