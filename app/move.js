// What's at the old address once the site has moved. A browser keeps what a site saves for that address only, so somebody who has files here is offered to
// take them along; everybody else, and whoever comes with an invite link, goes straight on. Nothing here is deleted: ?stay shows this page again.
import { zipSync } from './zip.js';
const NEW = 'https://polifoli.com/'; const NAME = 'Polifoli'; const to = new URL('app/', NEW).href; const there = new URL(NEW).origin;
const $ = (id) => document.getElementById(id); const h1 = document.querySelector('h1'); const STORES = { parsel: 'files', 'parsel-key': 'key', reader: 'hand' }; const DOCS = '/files/Documents/';
const wait = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
/** Opens one that's there, without making it. */
const open = (name) => new Promise((yes) => { const r = indexedDB.open(name); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => yes(r.result); r.onerror = (e) => { e.preventDefault(); yes(null); }; });
const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function have() {
  const out = [];
  for (const [db, store] of Object.entries(STORES)) {
    const d = await open(db); if (!d) continue;
    if (d.objectStoreNames.contains(store)) { const s = d.transaction(store).objectStore(store); const [keys, all] = await Promise.all([wait(s.getAllKeys()), wait(s.getAll())]); keys.forEach((key, i) => out.push({ db, store, key, value: all[i] })); }
    d.close();
  }
  // The last things typed before a tab was closed: disk.js explains.
  let left = []; try { left = JSON.parse(localStorage.getItem('parsel-left')) || []; } catch { /* cut short */ }
  for (const [key, mtime, data] of left) {
    const at = out.findIndex((x) => x.db === 'parsel' && x.key === key); if (at >= 0) out.splice(at, 1); if (mtime === undefined) continue;
    const bytes = data === undefined ? null : unpack(data); out.push({ db: 'parsel', store: 'files', key, value: bytes ? { mtime, size: bytes.length, data: bytes } : { dir: true, mtime } });
  }
  return out;
}
const onward = () => location.replace(to + location.hash);
const isFile = (x) => x.db === 'parsel' && !x.value.dir && x.key.startsWith(DOCS);
/** Any other tab with the old app saves and lets go first. */
const settled = async () => { const line = new BroadcastChannel('parsel-tabs'); line.postMessage('take'); await Promise.race([navigator.locks.request('parsel-files', () => {}), new Promise((r) => setTimeout(r, 12_000))]); line.close(); };

function hand(all) {
  const w = window.open(`${to}arrive.html?from=${encodeURIComponent(location.origin)}`, '_blank'); if (!w) return Promise.reject(new Error('Your browser stopped the new tab from opening. Allow pop-ups for this page, then try again.'));
  return new Promise((yes, no) => {
    let i = 0; let n = 0; let heard = Date.now(); let started = false; const files = all.filter(isFile).length;
    const msgs = [{ t: 'start', files }, ...all.map((x) => ({ t: 'put', ...x })), { t: 'local', items: Object.fromEntries(Object.entries(localStorage).filter(([k]) => k !== 'parsel-left')) }, { t: 'end' }];
    const more = () => { while (i < msgs.length && i - n < 8) w.postMessage(msgs[i++], there); };
    const end = (fn, x) => { clearInterval(watch); removeEventListener('message', on); fn(x); };
    const on = (e) => { if (e.origin !== there || e.source !== w) return; heard = Date.now(); const m = e.data; if (m.t === 'ready' && !started) { started = true; more(); } else if (m.t === 'got') { n = m.n; more(); } else if (m.t === 'done') end(m.added >= files ? yes : no, m.added >= files ? m.added : new Error('Not every file arrived.')); else if (m.t === 'no') end(no, new Error(m.why)); };
    const watch = setInterval(() => { if (w.closed) end(no, new Error('The new tab was closed before everything had arrived.')); else if (Date.now() - heard > 60_000) end(no, new Error(`${NAME} didn’t answer at the new address. Check your internet connection.`)); }, 500);
    addEventListener('message', on);
  });
}
async function zip(all) {
  const files = []; for (const x of all.filter(isFile)) { const d = x.value.data; files.push([x.key.slice(DOCS.length), d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : d, x.value.mtime]); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([zipSync(files)], { type: 'application/zip' })); a.download = 'Parsel files.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

const stay = new URLSearchParams(location.search).has('stay');
if (location.hash.length > 1 && !stay) onward(); // an invite link
else {
  let all = await have(); const n = all.filter(isFile).length;
  if ((!n || localStorage.getItem('moved')) && !stay) onward();
  else {
    const where = new URL(NEW).host; const home = navigator.standalone === true; // on an iPhone, what's on the Home Screen has its own storage, which no other page can write to
    h1.textContent = NAME === 'Parsel' ? 'Parsel has moved' : `Parsel is now ${NAME}`; const files = `${n} ${n === 1 ? 'file' : 'files'}`;
    $('say').textContent = home ? `It’s at ${where} now. You have ${files} here. Download a backup, then open ${where} and open your files there.` : `It’s at ${where} now. You have ${files} saved in this browser, which can come along. They stay here too.`;
    $('go').textContent = `Take my files to ${where}`; $('go').hidden = home || !n; $('zip').hidden = !n; if (home) { $('zip').textContent = 'Download a backup'; $('zip').className = ''; } document.body.hidden = false;
    $('zip').addEventListener('click', () => zip(all));
    let busy = settled().then(have).then((x) => { all = x; });
    $('go').addEventListener('click', async () => {
      $('go').disabled = true; $('say').textContent = 'Moving your files…';
      try { const done = hand(all); await done; localStorage.setItem('moved', '1'); h1.textContent = 'Your files have moved'; $('say').textContent = `They’re in the other tab, at ${where}. You can close this one.`; $('go').hidden = $('zip').hidden = true; for (const k of await caches.keys()) await caches.delete(k); } catch (e) { $('say').textContent = `${e.message} Nothing was lost: your files are still here.`; $('go').disabled = false; $('go').textContent = 'Try again'; }
    });
    $('go').disabled = true; await busy; $('go').disabled = false;
  }
}
