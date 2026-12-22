// Copie l'appli web dans desktop/web et y joint supabase-js, pour qu'elle s'ouvre sans Internet.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
const CDN = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js"></script>';
const html = readFileSync('../index.html', 'utf8');
if (!html.includes(CDN)) throw new Error('Balise supabase-js introuvable dans index.html : mettre prepare.mjs à jour.');
mkdirSync('web', {recursive: true});
writeFileSync('web/index.html', html.replace(CDN, '<script src="supabase.js"></script>'));
copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'web/supabase.js');
for (const f of ['icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']) copyFileSync('../' + f, 'web/' + f);
