const YT_RE = /https?:\/\/(?:www\.)?youtube\.com\/(?:@[\w.-]+|channel\/UC[\w-]+|c\/[\w.-]+|user\/[\w.-]+)/i;
const KICK_RE = /https?:\/\/(?:www\.)?kick\.com\/[\w-]+/i;
const VIDEO_RE = /youtu(?:\.be\/|be\.com\/(?:watch\?(?:.*&)?v=|live\/))([\w-]{11})/i;

// Only a channel's own page (/name) is its live stream; /name/clip/..., /name/videos etc. stay on Twitch.
const channel = () => /^\/[^/]+\/?$/.test(location.pathname) ? location.pathname.split('/')[1].toLowerCase() : null;
let frame = null;

// Top-nav button, placed right after Twitch's ⋮ menu.
// Built with createElementNS, not innerHTML, in case Twitch enforces Trusted Types.
const NS = 'http://www.w3.org/2000/svg';
const icon = paths => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  for (const [d, fill] of paths) {
    const p = s.appendChild(document.createElementNS(NS, 'path'));
    p.setAttribute('d', d);
    p.setAttribute('fill', fill);
  }
  return s;
};
const YT_ICON = icon([
  ['M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8z', '#f00'],
  ['M9.6 15.6 15.8 12 9.6 8.4z', '#fff'],
]);
const TW_ICON = icon([
  ['M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0 1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z', '#9146ff'],
]);
const KICK_ICON = icon([
  ['M3 0h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z', '#53fc18'],
  ['M6 4h4v5h2V7h2V4h4v5h-2v2h-2v2h2v2h2v5h-4v-3h-2v-2h-2v5H6z', '#000'],
]);
const COG_ICON = icon([
  ['M19.14 12.94a7 7 0 0 0 0-1.88l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.48-.41h-3.84a.5.5 0 0 0-.47.41l-.36 2.54a7 7 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58a7 7 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z', 'currentColor'],
]);

// Storage keys are '<site>:<twitch channel>'.
const SITES = {
  yt: { name: 'YouTube', icon: YT_ICON, re: YT_RE, base: 'https://www.youtube.com/@' },
  kick: { name: 'Kick', icon: KICK_ICON, re: KICK_RE, base: 'https://kick.com/' },
};

// Matches Twitch's own secondary buttons (their CSS vars, with fallbacks if they rename them).
document.documentElement.appendChild(document.createElement('style')).textContent = `
.t2y-bar{align-self:center;display:flex}
.t2y-btn{align-self:center;display:flex;align-items:center;gap:6px;height:30px;margin-left:8px;padding:0 10px;border:0;border-radius:4px;
  background:var(--color-background-button-secondary-default,#53535f61);color:var(--color-text-button-secondary,#efeff1);
  font:600 13px Inter,Roobert,sans-serif;cursor:pointer;white-space:nowrap;transition:background .1s}
.t2y-btn:hover{background:var(--color-background-button-secondary-hover,#53535f7a)}
.t2y-btn svg{width:20px;height:20px;flex:none}
.t2y-cover{position:absolute;inset:0;z-index:1000;background:#000}
.t2y-cover::after{content:"";position:absolute;top:50%;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:t2y-spin .8s linear infinite}
@keyframes t2y-spin{to{transform:rotate(360deg)}}
.t2y-offer{position:fixed;top:58px;right:16px;z-index:5000;display:flex;align-items:center;gap:4px;padding:8px 8px 8px 12px;border-radius:6px;
  background:var(--color-background-base,#18181b);color:var(--color-text-base,#efeff1);box-shadow:0 4px 16px #0009;font:13px Inter,Roobert,sans-serif}.t2y-offer .t2y-btn{margin-left:4px}
.t2y-ask{box-sizing:border-box;max-width:406px;overflow-wrap:anywhere;margin:auto;padding:18px;border:0;border-radius:8px;background:var(--color-background-base,#18181b);color:var(--color-text-base,#efeff1);box-shadow:0 4px 24px #000c;font:600 15px Inter,Roobert,sans-serif}
.t2y-ask::backdrop{background:#0009}
.t2y-ask form{display:grid;grid-template-columns:20px 340px;align-items:center;gap:10px;margin-top:14px}.t2y-ask svg{width:20px;height:20px}
.t2y-ask input{height:36px;padding:0 10px;border:1px solid #8886;border-radius:4px;background:var(--color-background-input,#0e0e10);color:inherit;font:400 14px Inter,Roobert,sans-serif}
.t2y-ask div{grid-column:2;display:flex;gap:8px}.t2y-ask .t2y-btn{margin:0;height:36px;padding:0 14px}
.t2y-ask .t2y-find{display:flex}.t2y-find input{flex:1;min-width:0}
.t2y-ask .t2y-lives{display:block;width:370px;max-height:min(300px,40vh);overflow-y:auto;margin:10px 0 18px;font-weight:400;font-size:13px}
.t2y-live{display:flex;align-items:center;gap:10px;width:100%;padding:6px;border:0;border-radius:4px;background:none;color:inherit;font:400 12px Inter,Roobert,sans-serif;text-align:left;cursor:pointer}
.t2y-live:hover,.t2y-live:focus-visible{background:var(--color-background-button-secondary-default,#53535f61)}
.t2y-live img{width:80px;height:45px;flex:none;object-fit:contain;border-radius:3px;background:#000}
.t2y-live>span{flex:1;min-width:0}.t2y-live span span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75}
.t2y-live span b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}`;

// One button per saved site (minus the one playing), Twitch while swapped, and the cog that sets the URLs.
const bar = document.createElement('div');
bar.className = 't2y-bar';
bar.oncontextmenu = e => { e.preventDefault(); settings(); };
let urls = null; // this channel's saved { yt, kick }, null until read
let playing = null; // the site in the frame: 'yt', 'kick', or null for Twitch or a one-off video
const button = (icon, text, title, onclick) => {
  const b = document.createElement('button');
  b.className = 't2y-btn';
  b.append(icon.cloneNode(true), text);
  b.title = title;
  b.setAttribute('aria-label', title);
  b.onclick = onclick;
  return b;
};
function label() {
  if (!urls) return bar.remove();
  const to = Object.keys(SITES).filter(k => urls[k] && k !== playing)
    .map(k => [SITES[k].icon, SITES[k].name, `Swap to ${urls[k]}`, () => swap(k)]);
  if (frame) to.unshift([TW_ICON, 'Twitch', 'Back to the Twitch stream', toTwitch]);
  // Short names once there are two, so they fit beside Twitch's search box.
  bar.replaceChildren(...to.map(([icon, name, ...rest]) => button(icon, to.length > 1 ? name : 'Switch to ' + name, ...rest)),
    button(COG_ICON, to.length ? '' : 'Find on YouTube / Kick', 'Find this streamer\'s live, or set their YouTube and Kick URLs', () => settings()));
}

function mountButton() {
  // Only on a page with a stream player: /directory, /settings etc. look like channel names to channel().
  if (!urls || !channel() || !findPlayer()) return bar.remove();
  // Climb from the ⋮ button to its wrapper that sits directly in the nav's flex row.
  let anchor = document.querySelector('button[data-a-target="ellipsis-button"]');
  while (anchor?.parentElement && !(anchor.parentElement.children.length > 1 && getComputedStyle(anchor.parentElement).display.includes('flex')))
    anchor = anchor.parentElement;
  if (anchor && bar.previousElementSibling !== anchor) anchor.after(bar);
}

// Redraw the buttons from storage: on a new channel, and whenever a URL changes (the cog, the popup, the offer).
async function refresh() {
  const ch = channel();
  if (!ch || !chrome.runtime?.id) return;
  const s = await saved(ch);
  if (channel() !== ch) return;
  urls = { yt: s.yt, kick: s.kick };
  label();
  mountButton();
}
chrome.storage.sync.onChanged.addListener(refresh);

// "<name> is live on YouTube" toast, shown by suggest().
const offer = document.createElement('div');
offer.className = 't2y-offer';

// Black backing under the frame: the frame stays hidden until its page has painted (see show()).
const cover = document.createElement('div');
cover.className = 't2y-cover'; // same spinner, same place as the one in the frame, so the hand-over doesn't show

function restore() {
  offer.remove();
  frame?.remove();
  cover.remove();
  frame = playing = null;
  label();
  document.querySelector('video')?.play();
}

// Saved YouTube/Kick URLs for ch, the one it was last left on first. auto is that URL (true, from before Kick, means YouTube).
async function saved(ch) {
  const s = await chrome.storage.sync.get(['yt:' + ch, 'kick:' + ch, 'auto:' + ch]);
  const auto = s['auto:' + ch], yt = s['yt:' + ch], kick = s['kick:' + ch];
  return { auto, yt, kick, urls: [yt, kick].filter(Boolean).sort((a, b) => (b === auto) - (a === auto)) };
}

// What was typed in a site's box, as a channel URL: a full URL, one without https://, or just the name. null if it's neither.
function toUrl(site, text) {
  const { re, base } = SITES[site];
  const url = /^(@?[\w-]+|@[\w.-]+)$/.test(text) ? base + text.replace('@', '') : /^https?:/i.test(text) ? text : 'https://' + text;
  return url.match(re)?.[0] || null;
}

// The search half of the cog's box, for streamers who go by another name there: streams live now on either site that match
// their Twitch name, or whatever is typed instead. Picking one saves its channel for ch and plays it.
function finder(ch, box) {
  const form = document.createElement('form');
  form.className = 't2y-find';
  const input = form.appendChild(document.createElement('input'));
  input.value = ch;
  input.setAttribute('aria-label', 'Search live streams');
  const go = form.appendChild(document.createElement('button'));
  go.className = 't2y-btn';
  go.textContent = 'Search';
  const lives = document.createElement('div');
  lives.className = 't2y-lives';
  lives.setAttribute('role', 'status');
  let latest = 0;
  form.onsubmit = async e => {
    e?.preventDefault();
    const text = input.value.trim(), n = ++latest;
    if (!text || !alive()) return;
    lives.textContent = 'Searching YouTube and Kick…';
    const found = await chrome.runtime.sendMessage({ find: text }).catch(() => null);
    if (n !== latest) return; // searched again meanwhile
    if (!found?.length) return lives.textContent = found ? `Nothing live matches "${text}". Try another name, or a word from their stream title.` : 'Search failed. Try again.';
    lives.replaceChildren(...found.map(r => {
      const b = document.createElement('button');
      b.className = 't2y-live';
      b.title = r.url;
      const img = b.appendChild(document.createElement('img'));
      img.alt = '';
      img.src = r.img;
      const words = b.appendChild(document.createElement('span'));
      words.appendChild(document.createElement('b')).textContent = r.name;
      for (const t of [r.title, r.info]) if (t) words.appendChild(document.createElement('span')).textContent = t;
      b.append(SITES[r.site].icon.cloneNode(true));
      b.onclick = async () => {
        box.close();
        if (!alive() || channel() !== ch) return;
        await chrome.storage.sync.set({ [`${r.site}:${ch}`]: r.url, ['auto:' + ch]: r.url });
        if (channel() === ch && findPlayer()) show(findPlayer(), r.src, r.site);
      };
      return b;
    }));
  };
  form.onsubmit();
  return [form, lives];
}

// The cog: a box that finds this streamer's live (see finder), with their YouTube and Kick URLs below. An empty one has no
// button. A YouTube video link plays just that video, this time only (e.g. the channel runs several lives and the wrong one
// played); the saved URL stays. note: why it opened by itself, when the saved channels turned out not to be live.
async function settings(note) {
  if (!alive()) return;
  const ch = channel();
  if (!ch) return;
  const s = await saved(ch);
  const box = document.createElement('dialog');
  box.className = 't2y-ask';
  const form = document.createElement('form');
  const inputs = {};
  for (const [site, { name, icon, re, base }] of Object.entries(SITES)) {
    const input = inputs[site] = document.createElement('input');
    // Nothing saved yet: start from a link on the page, if the streamer has one.
    input.value = s[site] || (!s.urls.length && [...document.querySelectorAll('a[href]')].map(a => a.href.match(re)?.[0]).find(Boolean)) || '';
    input.placeholder = base + ch;
    input.setAttribute('aria-label', name + ' URL');
    input.oninput = () => input.setCustomValidity('');
    form.append(icon.cloneNode(true), input);
  }
  const row = document.createElement('div');
  for (const text of ['Save', 'Cancel']) {
    const b = row.appendChild(document.createElement('button'));
    b.className = 't2y-btn';
    b.textContent = text;
    if (text === 'Cancel') b.type = 'button', b.onclick = () => box.close();
  }
  form.append(row);
  form.onsubmit = async e => {
    e.preventDefault();
    const set = {}, remove = [];
    let video;
    for (const [site, input] of Object.entries(inputs)) {
      const text = input.value.trim();
      if (site === 'yt' && (video = text.match(VIDEO_RE)?.[1])) continue;
      const url = text && toUrl(site, text);
      if (url === null) return input.setCustomValidity(`Not a ${SITES[site].name} channel URL`), input.reportValidity();
      url ? set[`${site}:${ch}`] = url : remove.push(`${site}:${ch}`);
      // The channel was left on this URL: follow the change, or it would open on one that's gone.
      if (s.auto && s.auto === s[site] && url !== s[site]) url ? set['auto:' + ch] = url : remove.push('auto:' + ch);
    }
    box.close();
    offer.remove();
    await chrome.storage.sync.remove(remove);
    await chrome.storage.sync.set(set);
    if (video && channel() === ch && findPlayer()) show(findPlayer(), `https://www.youtube.com/embed/${video}?autoplay=1`);
  };
  box.append(note || `Find ${ch}'s stream`, ...finder(ch, box), 'Or set their channels', form);
  // Keep typing away from Twitch's shortcuts; it also cancels the browser's own Esc.
  box.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') box.close(); };
  box.onclose = () => box.remove();
  document.querySelector('dialog.t2y-ask')?.close();
  document.body.appendChild(box).showModal();
}

// null for the mini-player Twitch keeps in the corner when you browse away from a channel.
const findPlayer = () => {
  const p = document.querySelector('.video-player__container') || document.querySelector('.video-player');
  return p?.closest('[class*="player__border--mini"]') ? null : p;
};

const notLive = (ch, urls) => `${ch} isn't live on ${urls.map(u => u.replace(/^https?:\/\/(www\.)?/i, '')).join(' or ')}. Is it one of these?`;

// The first of ch's saved channels that's live, as [url, embed src], or [] if none is.
// auto: swapping because we remembered this channel, so stay quiet if it isn't live. Otherwise offer to find it.
async function liveSrc(ch, auto) {
  const { urls } = await saved(ch); // last used first
  const srcs = await Promise.all(urls.map(u => chrome.runtime.sendMessage(u)));
  const i = srcs.findIndex(Boolean);
  if (i < 0 && urls.length && !auto) settings(notLive(ch, urls));
  return i < 0 ? [] : [urls[i], srcs[i]];
}

// Last YouTube volume, kept here because Brave wipes the embed's own storage when the tab closes (see volume.js).
let ytVol;
chrome.storage.local.get('vol').then(r => { ytVol = r.vol; });
// Popup's "Resume from live" setting, passed to embed.js in the URL (it runs in the page world, no chrome.storage).
let resumeLive = true;
// And its "Full YouTube player" setting: frame the real watch page (up to 1440p, see watch.js) instead of the embed.
let fullPlayer = true;
chrome.storage.sync.get({ resumeLive, fullPlayer }).then(r => { ({ resumeLive, fullPlayer } = r); });
addEventListener('message', e => {
  if (e.data === 't2y:painted' && e.source === frame?.contentWindow) return void (frame.style.visibility = '');
  if (!/^https:\/\/(www\.youtube|player\.kick)\.com$/.test(e.origin) || e.source !== frame?.contentWindow || !Number.isInteger(e.data?.t2yVol)) return;
  if (e.data.t2yVol !== ytVol && chrome.runtime?.id) chrome.storage.local.set({ vol: ytVol = e.data.t2yVol });
});

function show(player, src, site = null) {
  offer.remove();
  frame?.remove();
  playing = site;
  document.querySelector('video')?.pause();
  frame = document.createElement('iframe');
  if (fullPlayer) src = src.replace(/youtube\.com\/embed\/([\w-]{11})\?/, 'youtube.com/watch?v=$1&');
  const opts = `&t2y${ytVol != null ? '&vol=' + ytVol : ''}&live=${+resumeLive}`;
  frame.name = opts; // the watch page drops these from its URL; the name survives that and reloads (see volume.js)
  frame.src = src + opts;
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.allowFullscreen = true;
  // Hidden over the black cover until the player page has painted its own black + spinner (volume.js posts
  // 't2y:painted'): a frame that hasn't painted yet shows as a grey box. load is the fallback.
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1000;background:#000;visibility:hidden';
  frame.addEventListener('load', e => { e.target.style.visibility = ''; });
  player.append(cover, frame);
  label();
}

// After the extension reloads, this copy in an already-open tab is cut off (chrome.* calls fail silently);
// reloading the page brings in the new copy.
const alive = () => chrome.runtime?.id || location.reload();

function toTwitch() {
  if (!alive()) return;
  chrome.storage.sync.remove('auto:' + channel());
  restore();
}

// Swap to one site; the channel opens there next time.
async function swap(site) {
  if (!alive()) return;
  onNav(); // clicked just after moving to another channel: these buttons were the last one's
  const ch = channel(), url = urls?.[site], was = frame;
  if (!url) return;
  const src = await chrome.runtime.sendMessage(url);
  const player = findPlayer();
  if (channel() !== ch || frame !== was || !player) return; // a click or navigation happened while we were looking it up
  if (!src) return settings(notLive(ch, [url]));
  show(player, src, site);
  chrome.storage.sync.set({ ['auto:' + ch]: url });
}

// The popup's button: back to Twitch, or whichever saved site is live, the one used last first.
async function toggle() {
  if (!alive()) return;
  const ch = channel();
  if (frame) return toTwitch();
  if (!ch || !findPlayer()) return alert('No Twitch player on this page');
  if (!(await saved(ch)).urls.length) return settings();
  const [url, src] = await liveSrc(ch);
  if (!src || frame || channel() !== ch) return;
  show(findPlayer(), src, KICK_RE.test(url) ? 'kick' : 'yt');
  chrome.storage.sync.set({ ['auto:' + ch]: url });
}

// Channels left on YouTube last time: look the stream up as the page starts loading, keep Twitch hidden
// and paused meanwhile, and drop YouTube in the moment Twitch's player exists.
const hold = document.createElement('style');
hold.textContent = '.video-player video{visibility:hidden}';
// Twitch never plays underneath the YouTube frame (it resumes itself after ads etc.).
// Twitch treats those interrupted plays as blocked autoplay and falls back to muted, which then carries over
// to the next channel (same player, SPA nav). Undo that once Twitch plays again, unless you muted it yourself.
let interrupted = false;
addEventListener('play', e => { onNav(); if (hold.isConnected || frame) e.target.pause(), interrupted = true; }, true);
addEventListener('playing', e => {
  if (!interrupted || frame || hold.isConnected || !e.target.muted) return;
  try { if (JSON.parse(localStorage.getItem('video-muted')).default) return; } catch {}
  interrupted = false;
  document.querySelector('button[data-a-target="player-mute-unmute-button"]')?.click(); // Twitch's own button keeps its UI in sync
}, true);

async function checkAuto() {
  if (!alive()) return;
  const ch = channel();
  if (!ch) return;
  refresh();
  const { urls, auto } = await saved(ch);
  if (channel() !== ch) return;
  if (!auto) return suggest(ch, urls.length);
  document.documentElement.appendChild(hold);
  document.querySelector('video')?.pause(); // Twitch may already be playing this channel; hold only hides it
  const [url, src] = await liveSrc(ch, true);
  let player;
  while (src && !frame && channel() === ch && !(player = findPlayer())) await new Promise(r => setTimeout(r, 100));
  hold.remove();
  if (player && !frame && channel() === ch) show(player, src, KICK_RE.test(url) ? 'kick' : 'yt');
  else if (!frame) document.querySelector('video')?.play();
}

// First visit to a channel with nothing saved: check once whether youtube.com/@<same name> or kick.com/<same name>
// is live, and offer it. Each channel is only ever checked once, live or not; after that it's the button or the popup.
// Kept in local storage, not sync: sync caps at 512 keys and this grows with every channel you open.
async function suggest(ch, hasSaved) {
  if (hasSaved) return;
  // Wait for a Twitch player, so /directory, /search and other non-channel pages never get checked.
  for (let i = 0; i < 100 && channel() === ch && !findPlayer(); i++) await new Promise(r => setTimeout(r, 100));
  if (channel() !== ch || !findPlayer()) return;
  const k = 'chk:' + ch;
  if ((await chrome.storage.local.get(k))[k]) return;
  await chrome.storage.local.set({ [k]: 1 });
  const urls = ['https://www.youtube.com/@' + ch, 'https://kick.com/' + ch];
  const srcs = await Promise.all(urls.map(u => chrome.runtime.sendMessage(u)));
  if (!srcs.some(Boolean) || frame || channel() !== ch) return;
  // Watching either one saves every live one, so the button can fall back to the other later.
  const found = {};
  const buttons = urls.flatMap((url, i) => {
    if (!srcs[i]) return [];
    found[(i ? 'kick:' : 'yt:') + ch] = url;
    const b = document.createElement('button');
    b.className = 't2y-btn';
    b.title = url;
    b.append((i ? KICK_ICON : YT_ICON).cloneNode(true), i ? 'Kick' : 'YouTube');
    b.onclick = async () => {
      const player = findPlayer();
      if (!alive() || !player || channel() !== ch) return offer.remove();
      await chrome.storage.sync.set({ ...found, ['auto:' + ch]: url });
      show(player, srcs[i], i ? 'kick' : 'yt');
    };
    return [b];
  });
  const close = document.createElement('button');
  close.className = 't2y-btn';
  close.textContent = '✕';
  close.title = 'Not this one (it won\'t ask again)';
  close.onclick = () => offer.remove();
  offer.replaceChildren(ch + ' is live on', ...buttons, close);
  document.body.appendChild(offer);
}

// Popup: 'state' asks whether we're swapped, 'toggle' swaps.
chrome.runtime.onMessage.addListener((msg, _, reply) => {
  if (msg === 'state') reply(!!frame);
  if (msg === 'toggle') toggle();
});

// Category pages default to "Recommended For You"; force highest viewers unless a sort was picked.
const unsorted = u => /^\/directory\/(category|game)\//.test(u.pathname) && !u.search.includes('sort=');
// Direct loads: we run before Twitch boots, so rewriting the URL is enough. Later navs are caught by the click hook; reload is the fallback.
function sortByViewers(boot) {
  if (!unsorted(location)) return;
  const url = location.pathname + '?sort=VIEWER_COUNT';
  boot ? history.replaceState(history.state, '', url) : location.replace(url);
}
// In-app category links: send Twitch's router to the sorted URL instead (it re-renders on popstate).
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || !unsorted(new URL(a.href))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  history.pushState(null, '', new URL(a.href).pathname + '?sort=VIEWER_COUNT');
  dispatchEvent(new PopStateEvent('popstate', { state: null }));
}, true);

// Twitch is a SPA: drop the YouTube frame when navigating to another channel, and re-add the button if the nav re-renders.
let last = location.pathname;
sortByViewers(true);
mountButton();
checkAuto();
// Also run from the play listener: Twitch starts the new channel before the 1s tick would notice the nav.
function onNav() {
  if (location.pathname === last) return;
  last = location.pathname; sortByViewers(); urls = null; restore(); checkAuto();
}
setInterval(() => {
  mountButton();
  onNav();
  // Twitch sometimes rebuilds its player just after the page loads, taking our frame with it.
  if (frame && !frame.isConnected) findPlayer()?.append(cover, frame);
}, 1000);
