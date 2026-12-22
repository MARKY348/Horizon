// Vérifie l'appli installée : ouverture, mode sans compte, sauvegarde, données gardées après fermeture.
import {chromium} from 'playwright-core';
import {spawn, execSync} from 'node:child_process';
import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
const exe = join(process.env.LOCALAPPDATA, 'Horizon', 'horizon.exe');
if (!existsSync(exe)) throw new Error('Appli introuvable : ' + exe);
const attendre = ms => new Promise(r => setTimeout(r, ms));
const verifier = (ok, texte) => { if (!ok) throw new Error('ÉCHEC : ' + texte); console.log('OK :', texte); };
async function ouvrir() {
  const p = spawn(exe, {env: {...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222'}});
  p.stderr.on('data', d => console.log('Appli :', String(d).trim()));
  p.on('exit', c => console.log('Appli fermée, code', c));
  for (let i = 0; i < 30; i++) {
    await attendre(1000);
    try {
      const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
      const page = b.contexts()[0].pages()[0];
      if (page) { await page.waitForSelector('#auLocal', {state: 'visible', timeout: 20000}); return {p, b, page}; }
      await b.close();
    } catch (e) { if (p.exitCode !== null) throw new Error('L\'appli s\'est fermée toute seule, code ' + p.exitCode); if (i === 29) { console.log(execSync('powershell -c "Get-CimInstance Win32_Process | ? { $_.Name -match \'horizon|webview2\' } | select Name,CommandLine | fl"').toString()); throw e; } }
  }
  throw new Error('Fenêtre introuvable');
}
async function fermer({p, b}) { await b.close(); execSync(`taskkill /PID ${p.pid} /T`); await attendre(4000); }

process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
let h = await ouvrir();
console.log('Adresse interne :', h.page.url());
const auth = await h.page.evaluate(async () => (await fetch(SB_URL + '/auth/v1/health', {headers: {apikey: SB_KEY}})).status);
verifier(auth === 200, 'le service de comptes répond depuis l\'appli');
await h.page.click('#auLocal');
await h.page.evaluate(() => ajouterTout({tx: {essai1: {type: 'dep', montant: 4250, cat: 'epicerie', date: auj(), note: 'Essai', cree: new Date().toISOString()}}}));
verifier(await h.page.evaluate(() => st.tx.size) === 1, 'une dépense s\'ajoute sans compte');
await h.page.evaluate(() => { location.hash = 'categories'; });
await h.page.evaluate(() => document.getElementById('svgExp').click());
await attendre(5000);
const dl = readdirSync(join(process.env.USERPROFILE, 'Downloads'));
verifier(dl.some(f => /\.json$/i.test(f)), 'la sauvegarde se télécharge (' + dl.join(', ') + ')');
await fermer(h);

h = await ouvrir();
await h.page.click('#auLocal');
verifier(await h.page.evaluate(() => st.tx.size) === 1, 'la dépense est encore là après avoir fermé et rouvert');
await h.page.evaluate(() => { location.hash = 'accueil'; });
await attendre(1000);
console.log('CAPTURE:' + (await h.page.screenshot({type: 'jpeg', quality: 45})).toString('base64'));
await fermer(h);
