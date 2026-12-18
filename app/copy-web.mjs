// Copies the web app (the same files GitHub Pages serves) into www/ for the Android build.
import {cpSync, rmSync, mkdirSync, writeFileSync} from 'node:fs';
const root = new URL('../', import.meta.url).pathname, www = new URL('./www/', import.meta.url).pathname;
rmSync(www, {recursive: true, force: true}); mkdirSync(www);
for (const f of ['index.html', 'ondevice.mjs', 'version.json', 'manifest.webmanifest']) cpSync(root + f, www + f);
for (const d of ['vendor', 'models', 'icons']) cpSync(root + d, www + d, {recursive: true});
console.log('web files copied to www/');
