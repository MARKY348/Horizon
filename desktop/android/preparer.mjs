// Après « tauri android init » : notre activité, et pas de copie des données dans la sauvegarde Google.
import {copyFileSync, readFileSync, writeFileSync, existsSync} from 'node:fs';
const base = 'src-tauri/gen/android/app/src/main/';
const act = base + 'java/io/github/marky348/horizon/MainActivity.kt';
if (!existsSync(act)) throw new Error('MainActivity.kt introuvable : ' + act);
copyFileSync('android/MainActivity.kt', act);
const f = base + 'AndroidManifest.xml', s = readFileSync(f, 'utf8');
const n = s.includes('android:allowBackup') ? s.replace(/android:allowBackup="[^"]*"/, 'android:allowBackup="false"') : s.replace('<application', '<application android:allowBackup="false"');
if (n === s && !s.includes('allowBackup="false"')) throw new Error('AndroidManifest.xml non modifié');
writeFileSync(f, n);
