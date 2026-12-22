// Import de relevés PDF, avec des relevés entièrement inventés (jamais de vrai relevé ici : le dépôt est public).
// Usage : node tests/releves.cjs   (CAPTURES=dossier pour garder des images)
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const FAUX = fs.readFileSync(path.join(__dirname, 'connexion.cjs'), 'utf8').match(/const FAUX = `([\s\S]*?)`;/)[1];
const PRENOM = 'CAMILLE', NOM = 'EXEMPLE-FICTIF';
// Ouvre au test l'import en cours et l'écriture des opérations, sans toucher à index.html
const CROCHET = '\nwindow.t={get imp(){return imp},set ecrire(f){ecrireTx=f}};\nhot?.ready?';
let rates = 0;
const v = (ok, t, d) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t + (ok || d === undefined ? '' : '\n        ' + JSON.stringify(d))); if (!ok) rates++; };

// Un mot posé : [x, y, texte] à gauche, ou [x, y, texte, 'd'] aligné à droite sur x
const entete = [[40, 60, `${PRENOM} ${NOM}`], [40, 72, '123 RUE INVENTEE'], [40, 84, 'QUEBEC QC  G1A 1A1']];
const table = (y0, pas, lignes, cols) => lignes.flatMap((l, i) => l.map((t, k) => t === '' || t == null ? null : [cols[k][0], y0 + i * pas, t, cols[k][1]]).filter(Boolean));
const R = {};

R['carte, deux dates, encadré à droite, période sur deux années'] = {
  pages: [[...entete, [40, 100, `${PRENOM} ${NOM} 4500 12** **** 9876`], [40, 112, 'STATEMENT FROM DEC 10, 2025 TO JAN 11, 2026'], [40, 140, 'PREVIOUS ACCOUNT BALANCE'], [330, 140, '$846.15', 'd'],
    [40, 168, 'TRANSACTION'], [82, 168, 'POSTING'], [40, 175, 'DATE'], [82, 175, 'DATE'], [170, 171, 'ACTIVITY DESCRIPTION'], [330, 171, 'AMOUNT ($)', 'd'],
    ...[['DEC 12', 'DEC 13', 'CAFE DU COIN 12', '$3.02', 1], ['DEC 14', 'DEC 15', 'COLIS EXPRESS QC 555-555-0199 ON', '$17.32'], ['DEC 30', 'JAN 02', 'BOUTIQUE EN LIGNE 35318809999', '$1,212.71'], ['JAN 03', 'JAN 05', 'PAYMENT - THANK YOU / PAIEMENT - MERCI', '-$300.00'], ['JAN 04', 'JAN 05', 'SOULIERS INVENTES RETOUR', '-$20.00'], ['JAN 11', 'JAN 11', 'EPICERIE FICTIVE', '$88.40']]
      .flatMap(([a, b, c, d, dev], i) => [[40, 190 + i * 32, a], [82, 190 + i * 32, b], [122, 190 + i * 32, c], [330, 190 + i * 32, d, 'd'], [122, 200 + i * 32, '7472074036480003071' + i], ...(dev ? [[122, 210 + i * 32, 'Foreign Currency-USD 2.25'], [250, 210 + i * 32, 'Exchange rate-1.342222']] : [])]),
    [380, 140, 'IMPORTANT INFORMATION'], [380, 168, 'Previous points balance'], [560, 168, '3,703', 'd'], [380, 190, 'Minimum payment'], [560, 190, '$52.00', 'd'], [380, 206, 'Payment due date'], [560, 206, 'FEB 02, 2026', 'd'], [380, 222, 'Credit limit'], [560, 222, '$3,000.00', 'd'], [380, 254, 'Payments & credits'], [560, 254, '-$320.00', 'd'], [380, 286, 'Interest'], [560, 286, '$42.90', 'd'], [380, 318, 'NEW BALANCE'], [560, 318, '$2,084.01', 'd'],
    [40, 600, 'NEW BALANCE'], [330, 600, '$2,084.01', 'd'], [40, 612, 'PAYMENT DUE DATE FEB 02, 2026']]],
  ops: [['2025-12-12', 'CAFE DU COIN 12', -302], ['2025-12-14', 'COLIS EXPRESS QC ON', -1732], ['2025-12-30', 'BOUTIQUE EN LIGNE', -121271], ['2026-01-03', /PAYMENT.*MERCI/, 30000, 'paie'], ['2026-01-04', 'SOULIERS INVENTES RETOUR', 2000], ['2026-01-11', 'EPICERIE FICTIVE', -8840]]};

R['compte chèques, date non répétée, description sur deux lignes, solde'] = {
  pages: [[...entete, [40, 110, 'Your account number: 01234-5012345'], [40, 124, 'From December 1, 2025 to December 31, 2025'], [40, 160, 'Date'], [90, 160, 'Description'], [390, 160, 'Withdrawals ($)', 'd'], [470, 160, 'Deposits ($)', 'd'], [560, 160, 'Balance ($)', 'd'],
    [90, 176, 'Opening Balance'], [560, 176, '1,000.00', 'd'], [40, 192, '01 Dec'], [90, 192, 'Payroll Deposit'], [90, 204, 'ENTREPRISE FICTIVE'], [470, 204, '2,150.25', 'd'], [90, 218, 'Interac purchase - 1234'], [90, 230, 'MARCHE INVENTE'], [390, 230, '50.25', 'd'], [560, 230, '3,100.00', 'd'],
    [40, 246, '15 Dec'], [90, 246, 'Online Banking payment - 4321 VISA IMAGINAIRE'], [390, 246, '600.00', 'd'], [560, 246, '2,500.00', 'd'], [90, 262, 'Closing Balance'], [560, 262, '2,500.00', 'd']]],
  verifie: true, ops: [['2025-12-01', 'Payroll Deposit ENTREPRISE FICTIVE', 215025], ['2025-12-01', 'MARCHE INVENTE', -5025], ['2025-12-15', /VISA IMAGINAIRE/, -60000, 'paie']]};

const jm = [[60], [100], [150], [430, 'd'], [540, 'd']];
R['carte en français, jour et mois en chiffres, remise en %, CR'] = {
  pages: [[...entete, [40, 110, 'Numéro de carte 4540 XXXX XXXX 1234'], [40, 122, 'Date du relevé : 18 janvier 2026'], [40, 134, 'Paiement minimum 25,00 $   Limite de crédit 5 000,00 $'], [60, 160, 'Date de'], [100, 160, 'Date'], [60, 168, 'transaction J M'], [122, 168, 'd\'inscription J M'], [230, 168, 'Description'], [430, 168, 'Remises', 'd'], [540, 168, 'Montant ($)', 'd'],
    ...table(186, 14, [['19 12', '20 12', 'DEPANNEUR FICTIF QUEBEC QC', '1,00 %', '12,45'], ['02 01', '03 01', 'MEUBLES INVENTES LEVIS QC', '0,50 %', '1 234,56'], ['05 01', '05 01', 'PAIEMENT CAISSE', '', '500,00CR'], ['17 01', '18 01', 'RESTO IMAGINAIRE', '2,00 %', '45,10']], jm), [150, 250, 'Total'], [540, 250, '792,11', 'd']]],
  ops: [['2025-12-19', 'DEPANNEUR FICTIF QUEBEC QC', -1245], ['2026-01-02', 'MEUBLES INVENTES LEVIS QC', -123456], ['2026-01-05', 'PAIEMENT CAISSE', 50000, 'paie'], ['2026-01-17', 'RESTO IMAGINAIRE', -4510]]};

R['compte, date au milieu et collée (JAN02)'] = {
  pages: [[...entete, [300, 110, 'Statement From - To'], [300, 122, 'DEC 31/25 - JAN 30/26'], [300, 134, 'Statement date January 30, 2026'], [40, 160, 'Description'], [270, 160, 'Withdrawals', 'd'], [370, 160, 'Deposits', 'd'], [410, 160, 'Date'], [560, 160, 'Balance', 'd'],
    ...table(178, 14, [['STARTING BALANCE', '', '', 'DEC31', '250.00'], ['PAIE COMPAGNIE X', '', '1,000.00', 'JAN02', '1,250.00'], ['LOYER FICTIF', '900.00', '', 'JAN03', ''], ['EPICERIE FICTIVE', '40.55', '', 'JAN03', '309.45'], ['FRAIS MENSUELS', '10.00', '', 'JAN30', '299.45']], [[40], [270, 'd'], [370, 'd'], [410], [560, 'd']])]],
  verifie: true, ops: [['2026-01-02', 'PAIE COMPAGNIE X', 100000], ['2026-01-03', 'LOYER FICTIF', -90000], ['2026-01-03', 'EPICERIE FICTIVE', -4055], ['2026-01-30', 'FRAIS MENSUELS', -1000]]};

R['compte en français, frais, retrait, dépôt, deux pages'] = {
  pages: [[...entete, [40, 110, 'Folio 1234567 EOP'], [40, 122, 'Relevé du 1 au 30 novembre 2025'], [40, 160, 'Date'], [80, 160, 'Code'], [120, 160, 'Description'], [350, 160, 'Frais', 'd'], [420, 160, 'Retrait', 'd'], [490, 160, 'Dépôt', 'd'], [560, 160, 'Solde', 'd'],
      ...table(178, 14, [['', '', 'Solde reporté', '', '', '', '1 500,00'], ['1 NOV', 'RA', 'Retrait au guichet', '', '60,00', '', '1 440,00'], ['14 NOV', 'DI', 'Paie / EMPLOYEUR INVENTE', '', '', '1 321,09', '2 761,09']], [[40], [80], [120], [350, 'd'], [420, 'd'], [490, 'd'], [560, 'd']])],
    [[40, 60, 'Date'], [80, 60, 'Code'], [120, 60, 'Description'], [350, 60, 'Frais', 'd'], [420, 60, 'Retrait', 'd'], [490, 60, 'Dépôt', 'd'], [560, 60, 'Solde', 'd'],
      ...table(78, 14, [['20 NOV', 'VWI', 'Virement Interac à /Alex Inventé/', '', '100,00', '', '2 661,09'], ['28 NOV', 'PWW', 'Paiement facture - Hydro Fictive', '', '161,09', '', '2 500,00']], [[40], [80], [120], [350, 'd'], [420, 'd'], [490, 'd'], [560, 'd']])]],
  verifie: true, ops: [['2025-11-01', /Retrait au guichet/, -6000], ['2025-11-14', /EMPLOYEUR INVENTE/, 132109], ['2025-11-20', /Virement Interac/, -10000], ['2025-11-28', /Hydro Fictive/, -16109]]};

R['carte, section des paiements en positif, catégories'] = {
  pages: [[...entete, [40, 110, 'Your statement period: November 13 to December 12, 2025'], [40, 122, 'Minimum payment $10.00   Credit limit $8,000.00'], [40, 150, 'Your payments'], [40, 164, 'Trans'], [90, 164, 'Post'], [40, 172, 'date'], [90, 172, 'date'], [140, 172, 'Description'], [560, 172, 'Amount($)', 'd'], [40, 188, 'Nov 28'], [90, 188, 'Dec 01'], [140, 188, 'PAYMENT THANK YOU/PAIEMEN T MERCI'], [560, 188, '250.00', 'd'], [140, 204, 'Total payments'], [560, 204, '$250.00', 'd'],
    [40, 240, 'Your new charges and credits'], [40, 254, 'Trans date'], [90, 254, 'Post date'], [140, 254, 'Description'], [400, 254, 'Spend Categories'], [560, 254, 'Amount($)', 'd'], ...table(270, 14, [['Nov 14', 'Nov 15', 'PIZZERIA INVENTEE MONTREAL QC', 'Restaurants', '32.10'], ['Nov 30', 'Dec 01', 'NEW BALANCE STORE LAVAL QC', 'Retail', '140.00'], ['Dec 10', 'Dec 11', 'LIBRAIRIE FICTIVE', 'Retail', '-15.00']], [[40], [90], [140], [400], [560, 'd']]), [140, 320, 'Total for 4500 XXXX XXXX 9876'], [560, 320, '$157.10', 'd']]],
  ops: [['2025-11-28', /PAYMENT/, 25000, 'paie'], ['2025-11-14', /PIZZERIA INVENTEE/, -3210], ['2025-11-30', /NEW BALANCE STORE/, -14000], ['2025-12-10', /LIBRAIRIE/, 1500]]};

R['compte, titres « deducted / added », dates abrégées avec point'] = {
  pages: [[...entete, [40, 110, 'For the period ending December 31, 2025'], [420, 150, 'Amounts deducted', 'd'], [495, 150, 'Amounts added', 'd'], [40, 160, 'Date'], [90, 160, 'Description'], [420, 160, 'from your account ($)', 'd'], [495, 160, 'to your account ($)', 'd'], [565, 160, 'Balance ($)', 'd'],
    ...table(178, 14, [['Dec. 01', 'Opening balance', '', '', '100.00'], ['Dec. 04', 'INTERAC e-Transfer Received', '', '75.00', '175.00'], ['Dec. 20', 'Debit Card Purchase, PHARMACIE FICTIVE', '25.10', '', '149.90'], ['Dec. 31', 'Closing totals', '25.10', '75.00', '']], [[40], [90], [420, 'd'], [495, 'd'], [565, 'd']])]],
  verifie: true, ops: [['2025-12-04', /e-Transfer/, 7500], ['2025-12-20', /PHARMACIE/, -2510]]};

R['compte, un seul montant sans signe, sens déduit du solde'] = {
  pages: [[...entete, [40, 110, 'Relevé du 2025-10-01 au 2025-10-31'], [40, 160, 'Date'], [120, 160, 'Transaction'], [450, 160, 'Montant', 'd'], [560, 160, 'Solde', 'd'], ...table(178, 14, [['2025-10-01', 'Solde d\'ouverture', '', '500,00 $'], ['2025-10-02', 'DEPOT DIRECT INVENTE', '200,00 $', '700,00 $'], ['2025-10-09', 'GARAGE FICTIF', '150,00 $', '550,00 $']], [[40], [120], [450, 'd'], [560, 'd']])]],
  verifie: true, ops: [['2025-10-02', 'DEPOT DIRECT INVENTE', 20000], ['2025-10-09', 'GARAGE FICTIF', -15000]]};

R['mise en page inconnue, sans titres : demande de confirmer'] = {
  pages: [[...entete, [40, 110, 'Coopérative inventée, 31 octobre 2025'], ...table(170, 15, [['05/10/2025', 'QUINCAILLERIE FICTIVE', '31,20'], ['14/10/2025', 'CINEMA INVENTE', '18,00'], ['22/10/2025', 'FLEURISTE FICTIF', '40,00']], [[40], [120], [520, 'd']])]],
  confirmer: true, ops: [['2025-10-05', 'QUINCAILLERIE FICTIVE', -3120], ['2025-10-14', 'CINEMA INVENTE', -1800], ['2025-10-22', 'FLEURISTE FICTIF', -4000]]};

(async () => {
  const demandes = [];
  const srv = http.createServer((q, r) => { demandes.push(q.method + ' ' + q.url); const f = path.join(RACINE, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'}); r.end(f.endsWith('index.html') ? fs.readFileSync(f, 'utf8').replace('\nhot?.ready?', () => CROCHET) : fs.readFileSync(f)); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const g = await b.newPage();
  const pdf = async (pages, extra = '') => { await g.setContent(`<style>@page{size:612pt 792pt;margin:0}body{margin:0;font:8pt Arial,sans-serif}section{position:relative;width:612pt;height:791pt;overflow:hidden;break-after:page}i{position:absolute;font-style:normal;white-space:pre}</style>${pages.map(p => `<section>${p.map(([x, y, t, d]) => `<i style="top:${y}pt;${d ? `right:${612 - x}pt` : `left:${x}pt`}">${t.replace(/&/g, '&amp;')}</i>`).join('')}</section>`).join('')}${extra}`); return g.pdf({preferCSSPageSize: true, printBackground: true}); };
  const p = await (await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2})).newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
  p.on('request', q => { if (!q.url().startsWith(url) && !/^(data|blob):/.test(q.url())) demandes.push('EXTERNE ' + q.url()); });
  await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX})); await p.route(/googleapis|gstatic/, r => r.abort());
  await p.goto(url);
  await p.evaluate(() => { localStorage.faux = JSON.stringify({u: {'a@x.ca': {p: 'motdepasse1', c: true}}, s: 'a@x.ca'}); }); await p.reload(); await p.waitForTimeout(600);
  await p.evaluate(() => { location.hash = 'categories'; }); await p.click('[data-sp=import]');
  const charger = async (buffer, name = 'releve.pdf', mimeType = 'application/pdf') => { await p.evaluate(() => { document.getElementById('toast').classList.remove('on'); }); await p.setInputFiles('#impFile', {name, mimeType, buffer}); await p.waitForFunction(() => document.getElementById('impFileT').textContent.startsWith('Choisir')); await p.waitForTimeout(150); };
  let n = 0; const avant = demandes.length;
  for (const [nom, r] of Object.entries(R)) {
    n++; await charger(await pdf(r.pages));
    const lu = await p.evaluate(() => t.imp && {i: t.imp.items.map(x => [x.date, x.desc, x.type === 'rev' ? x.montant : -x.montant, x.paie ? 'paie' : '', x.ok]), conf: !!t.imp.aConf, brut: JSON.stringify(t.imp), pdf: t.imp.pdf});
    const bon = lu && lu.i.length === r.ops.length && r.ops.every(([d, t, m, k], i) => { const x = lu.i[i]; return x[0] === d && (t instanceof RegExp ? t.test(x[1]) : x[1] === t) && x[2] === m && x[3] === (k || '') && x[4] === !k; });
    v(bon, nom, lu ? lu.i : await p.textContent('#tMsg'));
    if (!lu) continue;
    v(lu.conf === !!r.confirmer && (await p.isDisabled('#impGo')) === !!r.confirmer, r.confirmer ? '  import bloqué tant que ce n\'est pas confirmé' : '  colonnes reconnues sans aide', [lu.conf, lu.pdf]);
    if (r.verifie) v(lu.pdf.verifie, '  concorde avec les soldes du relevé', lu.pdf);
    v(!new RegExp(`${PRENOM}|${NOM}|INVENTEE,|G1A|RUE|\\d{7}|\\*\\*|XXXX|555-555`).test(lu.brut.replace(/PIZZERIA INVENTEE/g, '')), '  aucun nom, adresse ni numéro retenu', lu.brut);
    if (process.env.CAPTURES) await p.locator('#impBox').screenshot({path: `${process.env.CAPTURES}/${n}.png`});
  }
  const suite = demandes.slice(avant); v(suite.every(d => /^GET \/pdf\//.test(d)), 'pendant la lecture, aucune donnée ne quitte l\'appareil', suite);
  await p.click('#impConfGo'); v(!await p.isDisabled('#impGo'), 'colonnes confirmées : import permis');
  await charger(await pdf([[]], '<canvas width=400 height=300 style="background:#ccc"></canvas>')); v(/image numérisée/.test(await p.textContent('#tMsg')) && await p.isHidden('#impBox'), 'PDF numérisé : message clair');
  await charger(await pdf([entete.concat([[40, 200, 'Bonjour, voici une lettre sans aucune opération bancaire dedans, merci de votre confiance et à bientôt.']])])); v(/Aucune opération/.test(await p.textContent('#tMsg')), 'PDF sans opération : message clair');
  await charger(Buffer.from('%PDF-1.4 abîmé')); v(/abîmé/.test(await p.textContent('#tMsg')), 'PDF abîmé : message clair', await p.textContent('#tMsg'));
  // Le CSV marche comme avant, même après un relevé de carte
  await charger(await pdf(Object.values(R)[0].pages));
  await charger(Buffer.from('Date;Description;Montant\n2026-01-05;Epicerie Fictive;-20,50\n2026-01-06;Paie 4500 1234 5678 9876;1000,00\n'), 'r.csv', 'text/csv');
  const csv = await p.evaluate(() => t.imp.items.map(x => [x.date, x.desc, x.type, x.montant])); v(JSON.stringify(csv) === '[["2026-01-05","Epicerie Fictive","dep",2050],["2026-01-06","Paie","rev",100000]]', 'import CSV inchangé, numéro de carte retiré', csv);
  // Enregistrement : seules les lignes cochées, avec les corrections
  await p.evaluate(() => { window.ecrits = []; t.ecrire = async (id, o) => { ecrits.push(o); }; });
  await charger(await pdf(Object.values(R)[0].pages));
  await p.fill('[data-t="0"]', 'Café corrigé'); await p.uncheck('[data-ok="1"]'); await p.click('#impGo'); await p.waitForFunction(() => document.getElementById('impBox').hidden);
  const ec = await p.evaluate(() => ecrits); v(ec.length === 4 && ec[0].note === 'Café corrigé' && !ec.some(o => /PAYMENT|COLIS/.test(o.note)), 'enregistre les lignes cochées et les corrections', ec);
  v(Object.keys(ec[0]).sort().join() === 'cat,cree,date,montant,note,par,source,type', 'rien d\'autre n\'est enregistré', Object.keys(ec[0]));
  await b.close(); srv.close(); console.log(rates ? rates + ' échec(s)' : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
