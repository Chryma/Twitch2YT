const YT_RE = /^https?:\/\/(?:www\.)?youtube\.com\/(?:@[\w.-]+|channel\/UC[\w-]+|c\/[\w.-]+|user\/[\w.-]+)/i;
const KICK_RE = /^https?:\/\/(?:www\.)?kick\.com\/[\w-]+/i;
const $ = id => document.getElementById(id);
const tw = $('tw'), yt = $('yt'), list = $('list');

async function render() {
  const all = await chrome.storage.sync.get(null);
  const rows = Object.keys(all).filter(k => /^(yt|kick):/.test(k)).map(k => [k.slice(k.indexOf(':') + 1), k]).sort().map(([ch, k]) => {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('span');
    name.title = 'Edit';
    name.style.cursor = 'pointer';
    name.onclick = () => { tw.value = ch; yt.value = all[k]; yt.focus(); };
    const link = document.createElement('a');
    link.href = all[k];
    link.target = '_blank';
    link.textContent = all[k].replace(/^https?:\/\/(www\.)?/, '');
    name.append(ch + ' → ', link);
    const x = document.createElement('button');
    x.textContent = '✕';
    x.title = 'Remove';
    x.onclick = () => chrome.storage.sync.remove(k, render);
    row.append(name, x);
    return row;
  });
  list.replaceChildren(...rows);
  if (!rows.length) list.innerHTML = '<span class="empty">No saved channels yet.</span>';
}

$('add').onsubmit = async e => {
  e.preventDefault();
  const v = yt.value.trim();
  const url = v.startsWith('@') ? 'https://www.youtube.com/' + v : /^(www\.)?kick\.com\//i.test(v) ? 'https://' + v : v;
  const key = KICK_RE.test(url) ? 'kick:' : YT_RE.test(url) ? 'yt:' : null;
  if (!key) return yt.setCustomValidity('Not a YouTube or Kick channel URL'), yt.reportValidity();
  await chrome.storage.sync.set({ [key + tw.value.trim().toLowerCase()]: url });
  tw.value = yt.value = '';
  render();
};
yt.oninput = () => yt.setCustomValidity('');

chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
  const ch = tab?.url?.match(/^https:\/\/www\.twitch\.tv\/(\w+)/)?.[1]?.toLowerCase();
  if (!ch) return;
  $('swapCard').hidden = false;
  $('sub').textContent = 'On twitch.tv/' + ch;
  const saved = await chrome.storage.sync.get(['yt:' + ch, 'kick:' + ch]);
  if (!Object.keys(saved).length) tw.value = ch;
  const swapped = await chrome.tabs.sendMessage(tab.id, 'state').catch(() => null);
  if (swapped === null) return $('swap').textContent = 'Reload the Twitch tab first', $('swap').disabled = true;
  if (swapped) $('swap').textContent = 'Back to Twitch';
  $('swap').onclick = () => { chrome.tabs.sendMessage(tab.id, 'toggle'); window.close(); };
});

chrome.storage.sync.get({ resumeLive: true }, r => { $('resumeLive').checked = r.resumeLive; });
$('resumeLive').onchange = e => chrome.storage.sync.set({ resumeLive: e.target.checked });
chrome.storage.sync.get({ vp9: true }, r => { $('vp9').checked = r.vp9; });
$('vp9').onchange = e => chrome.storage.sync.set({ vp9: e.target.checked });

render();
