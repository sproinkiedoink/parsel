// The new address's end of a move from an old one (move/ has the other end). A browser keeps what a site saves for that address only, so the page at the old
// address opens this one and hands it everything. It writes into the databases the app uses (disk.js, keys.js, src/reader/kept.js), before the app is opened.
//
// From the old page: { t: 'start', files, bytes }, then { t: 'put', db, store, key, value } for each thing and { t: 'local', items }, then { t: 'end' }.
// From here: { t: 'ready' }, { t: 'got', n } after each, and { t: 'done', added } or { t: 'no', why }.
const FROM = ['https://sproinkiedoink.github.io']; // nobody else may hand anything over
const STORES = { parsel: 'files', 'parsel-key': 'key', reader: 'hand' }; const LOCAL = ['parsel-left', 'accountId', 'coName', 'toldWhere', 'backedUp', 'phoneSetUp'];
const DOCS = '/files/Documents/'; const $ = (id) => document.getElementById(id); const say = (t) => { $('say').textContent = t; };
const from = new URLSearchParams(location.search).get('from'); const ok = FROM.includes(from) || (location.hostname === 'localhost' && /^http:\/\/localhost:\d+$/.test(from));
const wait = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
const open = async (name) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORES[name]); return wait(r); };
const tell = (m) => window.opener?.postMessage(m, from);

async function receive() {
  const dbs = {}; for (const n of Object.keys(STORES)) dbs[n] = await open(n);
  const keys = await wait(dbs.parsel.transaction('files').objectStore('files').getAllKeys());
  // Somebody who has used the new address already has files here: then what arrives goes beside them, as files in Documents, and nothing here is replaced.
  const beside = keys.some((k) => k.startsWith(DOCS) || /^\/app\/data\/docs\/.*\.json$/.test(k)); const taken = new Set(keys); let added = 0; let got = 0; let total = 0;
  const free = (p) => { const dot = p.lastIndexOf('.'); const [a, b] = dot > p.lastIndexOf('/') ? [p.slice(0, dot), p.slice(dot)] : [p, '']; let q = p; for (let n = 2; taken.has(q); n++) q = `${a} (${n})${b}`; taken.add(q); return q; };
  const put = async (db, key, value) => { const t = dbs[db].transaction(STORES[db], 'readwrite'); const end = new Promise((yes, no) => { t.oncomplete = yes; t.onabort = t.onerror = () => no(t.error); }); t.objectStore(STORES[db]).put(value, key); await end; };
  const one = async (m) => {
    if (m.t === 'start') { total = m.files; say(`${total} ${total === 1 ? 'file' : 'files'}`); return; }
    if (m.t === 'put') {
      if (STORES[m.db] !== m.store) return; let { key, value } = m;
      if (m.db === 'parsel') {
        const file = !value.dir && key.startsWith(DOCS);
        if (beside) { if (!file) return; const up = key.slice(0, key.lastIndexOf('/')); if (up !== DOCS.slice(0, -1)) for (let at = up; at.length >= DOCS.length; at = at.slice(0, at.lastIndexOf('/'))) if (!taken.has(at)) { taken.add(at); await put('parsel', at, { dir: true, mtime: value.mtime }); } key = free(key); }
        if (value.data instanceof Blob) value = { ...value, data: new Blob([await value.data.arrayBuffer()]) }; // its own copy: the other page's may go when that closes
        if (!value.dir && (value.data.size ?? value.data.byteLength) !== value.size) throw new Error(`“${key.split('/').pop()}” didn’t arrive whole.`);
        if (file) { added++; say(`${added} of ${total}`); }
      } else if (beside) return;
      await put(m.db, key, value); return;
    }
    if (m.t === 'local' && !beside) for (const [k, v] of Object.entries(m.items)) if (LOCAL.includes(k)) localStorage.setItem(k, v);
  };
  let line = Promise.resolve(); let over = false;
  await new Promise((done, no) => {
    addEventListener('message', (e) => {
      if (e.origin !== from || e.source !== window.opener || !e.data?.t) return;
      line = line.then(async () => {
        if (over) return; if (e.data.t === 'end') { over = true; done(); return; }
        await one(e.data); tell({ t: 'got', n: ++got });
      }).catch((x) => { over = true; no(x); });
    });
    tell({ t: 'ready', beside });
  });
  for (const d of Object.values(dbs)) d.close();
  return added;
}

(async () => {
  if (!ok || !window.opener) { location.replace('./'); return; }
  try {
    const added = await navigator.locks.request('parsel-files', { ifAvailable: true }, (lock) => { if (!lock) throw new Error('It’s open in another tab at the new address. Close that tab, then try again.'); return receive(); });
    tell({ t: 'done', added }); say('Your files are here.'); setTimeout(() => location.replace('./'), 900);
  } catch (e) { tell({ t: 'no', why: e.message }); document.querySelector('h1').textContent = 'Your files are still at the old address'; say(e.message); }
})();
