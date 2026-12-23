// Parcours de connexion d'Horizon avec une fausse base Supabase. Usage : node tests/connexion.cjs
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..');
const FAUX = `
(()=>{const lire=()=>JSON.parse(localStorage.faux||'{"u":{},"s":null}'),ecrire=o=>localStorage.faux=JSON.stringify(o);const cb=[];
const chaine=()=>{const p=new Proxy(function(){},{get:(_,k)=>k==='then'?(ok=>ok({data:[],error:null})):()=>p,apply:()=>p});return p};
const E=m=>({data:{user:null,session:null},error:new Error(m)});const ok=(o,mail)=>{o.s=mail;ecrire(o);const user={id:'id-'+mail,email:mail};return {data:{user,session:{user}},error:null}};
window.appels=[];
window.supabase={createClient:()=>({
 auth:{onAuthStateChange:f=>{cb.push(f);return {data:{subscription:{unsubscribe(){}}}}},
 getSession:async()=>{const o=lire();return {data:{session:o.s?{user:{id:'id-'+o.s,email:o.s}}:null}}},
 signUp:async({email,password})=>{const o=lire();if(o.u[email])return {data:{user:{identities:[]},session:null},error:null};o.u[email]={p:password,c:false};ecrire(o);return {data:{user:{identities:[1]},session:null},error:null}},
 resend:async a=>{appels.push(['resend',a.type]);return {error:null}},
 resetPasswordForEmail:async()=>({error:null}),
 verifyOtp:async({email,token,type})=>{const o=lire();if(token!=='123456'||!o.u[email])return E('Token has expired or is invalid');o.u[email].c=true;const r=ok(o,email);if(type==='recovery')cb.forEach(f=>f('PASSWORD_RECOVERY',r.data.session));return r},
 signInWithPassword:async({email,password})=>{const o=lire(),x=o.u[email];if(!x||x.p!==password)return E('Invalid login credentials');if(!x.c)return E('Email not confirmed');return ok(o,email)},
 updateUser:async({password})=>{const o=lire();o.u[o.s].p=password;ecrire(o);return {data:{user:{id:'id-'+o.s,email:o.s}},error:null}},
 signOut:async()=>{const o=lire();o.s=null;ecrire(o);return {error:null}}},
 rpc:async n=>{appels.push([n]);const o=lire();if(n==='supprimer_mon_compte'){delete o.u[o.s];ecrire(o);return {error:null}}return {data:n==='budget_perso'?'ABCDEFGHJKLMNPQR':n==='mes_budgets'?[{id:'ABCDEFGHJKLMNPQR',nom:'Personnel',perso:true,mien:true,membres:1,supprime_le:null}]:null,error:null}},
 from:()=>chaine(),channel:()=>chaine(),removeChannel(){}})}})();`;
let rates = 0;
const v = (ok, t) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + t); if (!ok) rates++; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(RACINE, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream'}); r.end(fs.readFileSync(f)); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), p = await (await b.newContext({locale: 'fr-CA', viewport: {width: 390, height: 844}})).newPage();
  p.setDefaultTimeout(5000);
  p.on('pageerror', e => { console.log('ERREUR PAGE', e.message); rates++; });
  await p.route(/jsdelivr/, r => r.fulfill({contentType: 'text/javascript', body: FAUX}));
  await p.route(/googleapis|gstatic/, r => r.abort());
  const T = s => p.textContent(s), vis = s => p.isVisible(s), go = () => p.click('#auGo'), pause = () => p.waitForTimeout(250);
  const ouvrir = async () => { await p.goto(url); await p.waitForFunction(() => !document.getElementById('auth').hidden || document.getElementById('etat').textContent !== 'Connexion…'); };
  await ouvrir();
  await p.click('#auBascule'); await p.fill('#auMail', 'a@x.ca'); await p.fill('#auMdp', 'court'); await go();
  v(/8 caractères/.test(await T('#auErr')), 'mot de passe trop court refusé');
  await p.fill('#auMdp', 'motdepasse1'); await p.check('#auVoir');
  v(await p.getAttribute('#auMdp', 'type') === 'text', 'le mot de passe peut s\'afficher');
  await go(); await pause();
  v(await vis('#auCode') && !await vis('#auMdp') && /a@x\.ca/.test(await T('#auTxt')), 'inscription : demande le code');
  await p.screenshot({path: process.env.CAPTURE || '/dev/null', type: 'png'}).catch(() => {});
  await p.fill('#auCode', '000000'); await go(); await pause();
  v(/incorrect ou expiré/.test(await T('#auErr')), 'mauvais code refusé');
  await p.click('#auRenvoi'); await pause();
  v(await p.evaluate(() => appels.some(a => a[0] === 'resend')), 'nouveau code demandé');
  await p.click('#auBascule'); await p.fill('#auMail', 'a@x.ca'); await p.fill('#auMdp', 'motdepasse1'); await go(); await pause();
  v(await vis('#auCode'), 'connexion sans confirmation : ramène au code');
  await p.fill('#auCode', '123 456'); await go(); await pause();
  v(!await vis('#auth') && await T('#sbMail') === 'a@x.ca', 'bon code : entre dans Horizon');
  await ouvrir(); await pause();
  v(!await vis('#auth'), 'reste connecté après avoir rouvert');
  await p.evaluate(() => document.getElementById('sbOut').click()); await p.waitForSelector('#auMail');
  v(true, 'déconnexion');
  await p.click('#auBascule'); await p.fill('#auMail', 'a@x.ca'); await p.fill('#auMdp', 'motdepasse1'); await go(); await pause();
  v(/existe déjà/.test(await T('#auErr')), 'inscription en double refusée');
  await p.click('#auBascule'); await p.click('#auOubli'); await p.fill('#auMail', 'a@x.ca'); await go(); await pause();
  await p.fill('#auCode', '111111'); await go(); await pause();
  v(await vis('#auCode') && /incorrect/.test(await T('#auErr')), 'mot de passe oublié : mauvais code refusé');
  await p.fill('#auCode', '123456'); await go(); await pause();
  v(await vis('#auMdp') && !await vis('#auCode'), 'mot de passe oublié : demande le nouveau mot de passe');
  await p.fill('#auMdp', 'nouveaumdp2'); await go(); await pause();
  v(!await vis('#auth'), 'nouveau mot de passe enregistré');
  await p.evaluate(() => document.getElementById('sbOut').click()); await p.waitForSelector('#auMail');
  await p.fill('#auMail', 'a@x.ca'); await p.fill('#auMdp', 'motdepasse1'); await go(); await pause();
  v(/incorrect/.test(await T('#auErr')), 'ancien mot de passe refusé');
  await p.fill('#auMdp', 'nouveaumdp2'); await go(); await pause();
  v(!await vis('#auth'), 'connexion avec le nouveau mot de passe');
  await p.evaluate(() => { location.hash = 'categories'; }); await p.click('[data-sp=compte]');
  await p.click('#sbSup'); v(await p.isDisabled('#supGo'), 'suppression : bloquée sans confirmation');
  if (process.env.CAPTURE2) await p.screenshot({path: process.env.CAPTURE2});
  await p.fill('#supMot', 'supprimer'); await p.click('#supGo'); await p.waitForSelector('#auMail');
  v(await p.evaluate(() => !Object.keys(JSON.parse(localStorage.faux).u).length), 'compte supprimé, retour à la connexion');
  v(!await p.locator('#auLocal').count() && await vis('#auth'), 'compte obligatoire : aucune entrée sans compte');
  await p.evaluate(() => { localStorage['boussole-sans-compte'] = '1'; }); await ouvrir(); await pause();
  v(await vis('#auth'), "l'ancien choix « sans compte » n'ouvre plus Horizon");
  const q = await (await b.newContext({locale: 'fr-CA'})).newPage(); await q.route(/jsdelivr|googleapis|gstatic/, r => r.abort()); await q.goto(url); await q.waitForTimeout(500);
  v(await q.isVisible('#auth') && /Pas de connexion/.test(await q.textContent('#auTitre')), 'service injoignable : avis, Horizon reste fermé');
  await b.close(); srv.close(); console.log(rates ? rates + ' échec(s)' : 'Tout passe'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
