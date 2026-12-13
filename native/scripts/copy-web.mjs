// Copy the website (the folder above) into www/, which is what goes inside the apps.
// Only the files the app needs: no service worker, since an app updates through the store.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const here = fileURLToPath(new URL('..', import.meta.url)), site = join(here, '..'), out = join(here, 'www');
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'manifest.webmanifest', 'css', 'js', 'fonts', 'icons', 'workshops']) cpSync(join(site, f), join(out, f), { recursive: true });
console.log('www ready');
