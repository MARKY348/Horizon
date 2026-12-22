// Vérifie l'appli installée : ouverture, compte obligatoire, sauvegarde, données de l'appareil gardées après fermeture.
import {chromium} from 'playwright-core';
import {spawn, execSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
const exe = process.env.HORIZON_EXE || join(process.env.LOCALAPPDATA, 'Horizon', 'horizon.exe');
const aumid = process.env.HORIZON_AUMID; // paquet MSIX installé
if (!aumid && !existsSync(exe)) throw new Error('Appli introuvable : ' + exe);
const attendre = ms => new Promise(r => setTimeout(r, ms));
const verifier = (ok, texte) => { if (!ok) throw new Error('ÉCHEC : ' + texte); console.log('OK :', texte); };
const pidMsix = () => +(execSync('tasklist /FI "IMAGENAME eq Horizon.exe" /FO CSV /NH').toString().match(/^"Horizon\.exe","(\d+)"/im)?.[1] || 0);
async function ouvrir() {
  let p;
  if (aumid) {
    spawn('explorer.exe', ['shell:AppsFolder\\' + aumid]);
    await attendre(4000);
    const pid = pidMsix();
    if (!pid) throw new Error('Le paquet MSIX ne démarre pas');
    p = {pid, get exitCode() { return pidMsix() ? null : 0; }};
  } else {
    p = spawn(exe, {env: {...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222'}});
    p.stderr.on('data', d => console.log('Appli :', String(d).trim()));
    p.on('exit', c => console.log('Appli fermée, code', c));
  }
  for (let i = 0; i < 30; i++) {
    await attendre(1000);
    try {
      const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
      const page = b.contexts()[0].pages()[0];
      if (page) { await page.waitForFunction(() => { const a = document.getElementById('auth'), e = document.getElementById('etat'); return a && (!a.hidden || /appareil seulement/.test(e.textContent)); }, null, {timeout: 20000}); return {p, b, page}; }
      await b.close();
    } catch (e) { if (p.exitCode !== null) throw new Error('L\'appli s\'est fermée toute seule, code ' + p.exitCode); if (i === 29) { console.log(execSync('powershell -c "Get-CimInstance Win32_Process | ? { $_.Name -match \'horizon|webview2\' } | select Name,CommandLine | fl"').toString()); throw e; } }
  }
  throw new Error('Fenêtre introuvable');
}
async function fermer({p, b}) {
  await b.close();
  execSync(`taskkill /PID ${p.pid}`); // demande de fermeture normale, comme le X de la fenêtre
  for (let i = 0; i < 15 && p.exitCode === null; i++) await attendre(1000);
  verifier(p.exitCode !== null, 'l\'appli se ferme normalement');
  await attendre(2000);
}

process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
let h = await ouvrir();
console.log('Adresse interne :', h.page.url());
const [, url, cle] = readFileSync('../index.html', 'utf8').match(/SB_URL='([^']+)',SB_KEY='([^']+)'/);
const auth = await h.page.evaluate(async ([u, k]) => (await fetch(u + '/auth/v1/health', {headers: {apikey: k}})).status, [url, cle]);
verifier(auth === 200, 'le service de comptes répond depuis l\'appli');
const nbOps = page => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mon-budget-v1') || '{}').tx || {}).length);
verifier(await h.page.isVisible('#auMail') && !await h.page.locator('#auLocal').count(), 'un compte est obligatoire');
const jour = new Date().toISOString().slice(0, 10);
await h.page.evaluate(j => localStorage.setItem('mon-budget-v1', JSON.stringify({tx: {essai1: {type: 'dep', montant: 4250, cat: 'epicerie', date: j, note: 'Essai', cree: j + 'T12:00:00Z'}}})), jour);
// Playwright détourne les téléchargements tant qu'il est branché : on se débranche avant le clic.
await h.page.evaluate(() => { setTimeout(() => document.getElementById('svgExp').click(), 4000); });
await h.b.close();
await attendre(10000);
const dl = readdirSync(join(process.env.USERPROFILE, 'Downloads'));
verifier(dl.some(f => /\.json$/i.test(f)), 'la sauvegarde se télécharge (' + dl.join(', ') + ')');
await fermer(h);

h = await ouvrir();
verifier(await h.page.isVisible('#auIci'), 'les données saisies sans compte sont annoncées à la connexion');
verifier(await nbOps(h.page) === 1, 'les données de l\'appareil sont encore là après avoir fermé et rouvert');
console.log('CAPTURE:' + (await h.page.screenshot({type: 'jpeg', quality: 45})).toString('base64'));
await fermer(h);
