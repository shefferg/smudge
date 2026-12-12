// The same files run as a website and inside the App Store and Google Play apps.
// Inside an app, Capacitor puts its bridge on window.Capacitor; on the web it is not there.
const cap = window.Capacitor;
export const isApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

const asBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

// Save a picture the user made. In the browser it downloads; in an app a download goes nowhere,
// so the picture goes to the system share sheet, where "Save Image", Files, Photos and the rest are.
export async function saveImage(blob, name) {
  if (isApp && cap.Plugins.Filesystem && cap.Plugins.Share) {
    const { uri } = await cap.Plugins.Filesystem.writeFile({ path: name, data: await asBase64(blob), directory: 'CACHE' });
    try { await cap.Plugins.Share.share({ title: name, files: [uri] }); } catch (e) { /* closing the share sheet is not an error */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
