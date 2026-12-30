// The page Google sends people back to after signing in, and the one that shows its file picker. It hands what it's given to the tab with Parsel, and closes.
const line = new BroadcastChannel('parsel-google'); const say = (t) => { document.getElementById('say').textContent = t; };
const got = new URLSearchParams(location.hash.slice(1)); const state = got.get('state') || got.get('pick') || '';
history.replaceState(null, '', location.pathname); // the key doesn't stay in the address
const tell = (m) => line.postMessage({ state, ...m });
let done = false; const finish = (m, text) => { done = true; tell(m); say(text); setTimeout(() => window.close(), 60); };

line.onmessage = ({ data: m }) => {
  if (m.to !== state || !state) return;
  if (m.close) { done = true; window.close(); say('You can close this tab and go back to Parsel.'); return; }
  if (m.pick && !done) show(m.pick);
};
let shown = false;
function show({ token, app, types, many, origin }) {
  if (shown) return; shown = true;
  const s = document.createElement('script'); s.src = 'https://apis.google.com/js/api.js';
  s.onerror = () => finish({ error: 'Google’s file picker couldn’t be loaded.' }, 'Google’s file picker couldn’t be loaded.');
  s.onload = () => window.gapi.load('picker', () => {
    const { picker: P } = window.google; const view = new P.DocsView(P.ViewId.DOCS).setMimeTypes(types).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
    const b = new P.PickerBuilder().setAppId(app).setOAuthToken(token).setOrigin(origin).addView(view).setCallback((r) => {
      const what = r[P.Response.ACTION];
      if (what === P.Action.PICKED) finish({ ids: r[P.Response.DOCUMENTS].map((d) => d[P.Document.ID]) }, 'Your files are in Parsel.');
      else if (what === P.Action.CANCEL) finish({ ids: [] }, 'No files were added.');
    });
    if (many) b.enableFeature(P.Feature.MULTISELECT_ENABLED);
    say(''); b.build().setVisible(true);
  });
  document.head.append(s);
}
if (got.get('error')) finish({ error: got.get('error') }, 'Sign-in was cancelled. You can close this tab.');
else if (got.get('access_token')) { tell({ token: got.get('access_token'), expires: got.get('expires_in') }); tell({ ready: true }); say('You’re signed in. You can close this tab and go back to Parsel.'); }
else if (state) tell({ ready: true });
else say('This page only has something to do while you sign in to Google from Parsel.');
