// The storages a journal can be synced through. All of them belong to the user: Smudge has no server, and sees only its own hidden folder.
import { isApp, platform, plugin, asBase64 } from './native.js';
import { CLOUDS } from './config.js';

const fail = (code, info) => Object.assign(new Error(code), { info }); // 'auth' connect again · 'offline' · 'full' no room left · 'cloud' anything else
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';

// ---------- Google Drive ----------
const TOKEN = 'smudge-drive', session = { get: () => { try { return JSON.parse(sessionStorage.getItem(TOKEN)); } catch (e) { return null; } }, set: (v) => sessionStorage.setItem(TOKEN, JSON.stringify(v)), drop: () => sessionStorage.removeItem(TOKEN) };
const here = () => location.origin + location.pathname;
async function googleToken(ask) {
  if (isApp) { try { return (await plugin('GoogleDrive').authorize({ ask })).token; } catch (e) { throw fail(e.code === 'cancelled' ? 'cancelled' : 'auth', e.message); } }
  const t = session.get(); if (t && t.until > Date.now() + 60000) return t.token;
  if (!ask) throw fail('auth');
  // To Google's own page and back. The answer comes in the address, after the #, and takeAnswer() picks it up.
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem(TOKEN + '-state', state);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CLOUDS.googleWeb, redirect_uri: here(), response_type: 'token', scope: SCOPE, state }));
  return new Promise(() => {}); // the page is on its way out
}
// Back from Google: true when connected, false when refused, null when this is an ordinary opening of the app.
export function takeAnswer() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state') || !(q.has('access_token') || q.has('error'))) return null;
  const state = sessionStorage.getItem(TOKEN + '-state'); sessionStorage.removeItem(TOKEN + '-state'); history.replaceState(null, '', here() + '#/shelf');
  if (!state || q.get('state') !== state || !q.get('access_token') || !(q.get('scope') || '').includes('drive.appdata')) return false;
  session.set({ token: q.get('access_token'), until: Date.now() + Number(q.get('expires_in') || 3600) * 1000 }); return true;
}
async function google(url, init = {}, again = 0) {
  const token = await googleToken(false); let res;
  try { res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + token } }); } catch (e) { throw fail('offline'); }
  if (res.ok) return res;
  const text = await res.text().catch(() => '');
  if (res.status === 401) { if (isApp && !again) { await plugin('GoogleDrive').forget({ token }).catch(() => {}); return google(url, init, 1); } session.drop(); throw fail('auth'); }
  if (/storageQuotaExceeded/.test(text)) throw fail('full');
  if ((res.status === 429 || res.status >= 500 || /ateLimitExceeded/.test(text)) && again < 4) { await new Promise((r) => setTimeout(r, 700 * 2 ** again)); return google(url, init, again + 1); }
  throw fail(res.status === 403 ? 'auth' : 'cloud', res.status + ' ' + text.slice(0, 200));
}
const FIELDS = 'id,name,md5Checksum,modifiedTime', fileOf = (f) => ({ id: f.id, name: f.name, rev: f.md5Checksum || f.modifiedTime });
const drive = {
  id: 'google', name: 'Google Drive',
  here: () => (isApp ? platform === 'android' && CLOUDS.googleAndroid && !!plugin('GoogleDrive') : !!CLOUDS.googleWeb),
  connect: () => googleToken(true),
  async disconnect() { const t = session.get(); session.drop(); try { if (isApp) await plugin('GoogleDrive').forget({}); else if (t) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t.token), { method: 'POST', mode: 'no-cors' }); } catch (e) { /* it runs out by itself within the hour */ } },
  async list() {
    const out = new Map(), extra = []; let page = '';
    do {
      const r = await (await google(`${API}?` + new URLSearchParams({ spaces: 'appDataFolder', pageSize: '1000', orderBy: 'modifiedTime', fields: `nextPageToken,files(${FIELDS})`, ...(page && { pageToken: page }) }))).json();
      for (const f of r.files) { if (out.has(f.name)) extra.push(out.get(f.name)); out.set(f.name, fileOf(f)); } page = r.nextPageToken; // two files of one name (two devices at the same moment): the later one counts
    } while (page);
    for (const f of extra) await this.remove(f);
    return [...out.values()];
  },
  read: async (f) => (await google(`${API}/${f.id}?alt=media`)).blob(),
  async write(name, blob, old) {
    if (old && fileOf(await (await google(`${API}/${old.id}?fields=${FIELDS}`)).json()).rev !== old.rev) throw fail('again'); // another device has just written it: look again before writing over
    const meta = old ? {} : { name, parents: ['appDataFolder'] }, at = old ? `/${old.id}` : '', method = old ? 'PATCH' : 'POST';
    if (blob.size < 4e6) { // the details and the content in one message
      const b = 'smudge' + Math.random().toString(36).slice(2), body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/octet-stream\r\n\r\n`, blob, `\r\n--${b}--`]);
      return fileOf(await (await google(`${UP}${at}?uploadType=multipart&fields=${FIELDS}`, { method, headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })).json());
    }
    const go = (await google(`${UP}${at}?uploadType=resumable&fields=${FIELDS}`, { method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/octet-stream' }, body: JSON.stringify(meta) })).headers.get('Location');
    if (!go) throw fail('cloud', 'no upload address');
    return fileOf(await (await google(go, { method: 'PUT', body: blob })).json());
  },
  remove: async (f) => { try { await google(`${API}/${f.id}`, { method: 'DELETE' }); } catch (e) { if (!/^404/.test(e.info || '')) throw e; } },
};

// ---------- iCloud: only inside the iPhone and iPad app ----------
const ic = async (what, args) => { try { return await plugin('ICloud')[what](args); } catch (e) { throw fail(['auth', 'offline', 'full'].includes(e.code) ? e.code : 'cloud', e.message); } };
const bytes = async (b64) => (await fetch('data:application/octet-stream;base64,' + b64)).blob();
const icloud = {
  id: 'icloud', name: 'iCloud',
  here: () => isApp && platform === 'ios' && CLOUDS.icloud && !!plugin('ICloud'),
  connect: async () => { if (!(await ic('status')).available) throw fail('auth'); },
  disconnect: async () => {},
  list: async () => (await ic('list')).files.map((f) => ({ id: f.name, name: f.name, rev: f.rev })),
  read: async (f) => bytes((await ic('read', { name: f.name })).data),
  write: async (name, blob) => ({ id: name, name, rev: (await ic('write', { name, data: await asBase64(blob) })).rev }),
  remove: async (f) => { await ic('remove', { name: f.name }); },
};
export const clouds = () => [drive, icloud].filter((c) => c.here());
export const cloudOf = (id) => clouds().find((c) => c.id === id) || null;
