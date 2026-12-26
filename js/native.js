// The same files run as a website and inside the App Store and Google Play apps.
// Inside an app, Capacitor puts its bridge on window.Capacitor; on the web it is not there.
const cap = window.Capacitor;
export const isApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
export const platform = isApp && cap.getPlatform ? cap.getPlatform() : 'web';
export const plugin = (name) => (isApp && cap.Plugins && cap.Plugins[name]) || null;
const plug = (name) => (isApp && cap.Plugins && cap.Plugins[name]) || null;

// The page knows where it runs, so the look can follow the phone: <html class="app ios"> or <html class="app android">.
if (isApp) document.documentElement.classList.add('app', platform);

export const asBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

// Save a picture the user made. In the browser it downloads; in an app a download goes nowhere,
// so the picture goes to the system share sheet, where "Save Image", Files, Photos and the rest are.
export async function saveImage(blob, name) {
  const fs = plug('Filesystem'), share = plug('Share');
  if (fs && share) {
    const { uri } = await fs.writeFile({ path: name, data: await asBase64(blob), directory: 'CACHE' });
    try { await share.share({ title: name, files: [uri] }); } catch (e) { /* closing the share sheet is not an error */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Keep a file of any size. In an app: written to the device in pieces, then either left in the Downloads folder (Android) or handed to the share sheet.
// Returns 'downloads', 'shared' or 'downloaded'.
export async function saveFile(blob, name, where = 'share', onStep = () => {}) {
  const fs = plug('Filesystem'), share = plug('Share');
  if (fs && share) {
    const write = async (directory, path = name) => {
      const STEP = 3 * 1024 * 1024; let uri; // a multiple of three, so the pieces join up in base64
      for (let at = 0; at === 0 || at < blob.size; at += STEP) {
        const data = await asBase64(blob.slice(at, at + STEP));
        if (at === 0) uri = (await fs.writeFile({ path, data, directory })).uri; else await fs.appendFile({ path, data, directory });
        onStep(Math.min(1, (at + STEP) / blob.size));
      }
      return uri;
    };
    if (where === 'downloads') { try { await write('EXTERNAL_STORAGE', 'Download/' + name); return 'downloads'; } catch (e) { console.error(e); } } // an old Android that does not allow it: the share sheet
    try { for (const f of (await fs.readdir({ path: '', directory: 'CACHE' })).files) if (/\.smudge$/.test(f.name)) await fs.deleteFile({ path: f.name, directory: 'CACHE' }); } catch (e) { /* nothing left from before */ }
    const uri = await write('CACHE'); try { await share.share({ title: name, files: [uri] }); } catch (e) { return null; }
    return 'shared';
  }
  const file = new File([blob], name, { type: 'application/octet-stream' });
  // Opened from the home screen of an iPhone or iPad there is no download, but there is a share sheet with "Save to Files".
  if (navigator.standalone && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return null; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 600000);
  return 'downloaded';
}

// A small tap felt in the hand, as phone apps give when a tab changes or a page turns.
// 'tap' is the lightest; 'warn' goes with a question that deletes something. The website has none.
export function haptic(kind = 'tap') {
  const hp = plug('Haptics'); if (!hp) return;
  const done = (p) => p && p.catch && p.catch(() => {}); // a device without a vibration motor
  if (kind === 'warn') done(hp.notification({ type: 'WARNING' }));
  else if (kind === 'done') done(hp.notification({ type: 'SUCCESS' }));
  else done(hp.impact({ style: kind === 'firm' ? 'MEDIUM' : 'LIGHT' }));
}

// Android's back button and back gesture: close what is open, else go back a screen, and on the shelf leave the app.
// `onBack` returns true when it handled the press itself, and 'leave' where the press should put the app away.
export function onBackButton(onBack) {
  const appPlug = plug('App'); if (!appPlug) return;
  appPlug.addListener('backButton', ({ canGoBack }) => {
    const r = onBack();
    if (r === true) return;
    if (r !== 'leave' && canGoBack) history.back(); else if (appPlug.minimizeApp) appPlug.minimizeApp(); else appPlug.exitApp();
  });
}
