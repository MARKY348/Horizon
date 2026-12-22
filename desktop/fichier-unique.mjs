// Produit Horizon en un seul fichier .html : s'ouvre d'un double-clic, sans installation ni Internet.
import {readFileSync, writeFileSync} from 'node:fs';
const sortie = process.argv[2];
if (!sortie) throw new Error('Usage : node fichier-unique.mjs <sortie.html>');
const remplacer = (s, a, b) => { if (!s.includes(a)) throw new Error('Introuvable dans index.html : ' + a); return s.replace(a, () => b); };
const sb = readFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const icone = 'data:image/svg+xml;base64,' + readFileSync('../icon.svg').toString('base64');
let h = readFileSync('../index.html', 'utf8');
h = remplacer(h, '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js"></script>', '<script>' + sb + '</script>');
h = remplacer(h, 'href="icon.svg"', `href="${icone}"`);
h = remplacer(h, '<link rel="manifest" href="manifest.webmanifest">\n', '');
h = remplacer(h, '<link rel="apple-touch-icon" href="icon-180.png">\n', '');
writeFileSync(sortie, h);
