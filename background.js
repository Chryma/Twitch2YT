// Twitch chat on the full YouTube page (watch.js) is a third-party frame, so browsers that block third-party cookies
// (Brave by default) would show it logged out. Allow Twitch's cookies there, and only inside youtube.com.
chrome.runtime.onInstalled.addListener(() => chrome.contentSettings.cookies.set({
  primaryPattern: 'https://*.twitch.tv/*', secondaryPattern: 'https://www.youtube.com/*', setting: 'allow',
}));

// Resolves a YouTube or Kick channel URL to an embed URL for its current live stream (null if offline).
chrome.runtime.onMessage.addListener((url, _, reply) => {
  const kick = url.match(/kick\.com\/([\w-]+)/i)?.[1];
  const base = url.replace(/\/+$/, '').replace(/\/(live|streams|featured|videos)$/, '');
  (kick
    ? fetch('https://kick.com/api/v2/channels/' + kick)
      .then(r => r.json())
      .then(j => j.livestream && `https://player.kick.com/${kick}?autoplay=true`)
    : mostWatchedLive(base)
      .catch(() => null)
      .then(id => id || fetch(base + '/live')
        .then(r => r.text())
        .then(html => html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1]))
      .then(id => id && `https://www.youtube.com/embed/${id}?autoplay=1`))
    .then(src => reply(src || null), () => reply(null));
  return true;
});

// A channel can run several lives at once (The Game Awards: main, vertical, ASL, descriptive audio), and /live
// returns the newest, not the main one. Pick the live on the Live tab with the most viewers.
async function mostWatchedLive(base) {
  const html = await (await fetch(base + '/streams')).text();
  const data = JSON.parse(html.match(/ytInitialData = (\{.*?\});<\/script>/s)[1]);
  let best = null, bestViewers = -1;
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.lockupViewModel;
    if (v?.contentId && JSON.stringify(v.contentImage).includes('BADGE_STYLE_LIVE')) {
      const viewers = viewerCount(JSON.stringify(v.metadata));
      if (viewers > bestViewers) { best = v.contentId; bestViewers = viewers; }
    }
    Object.values(o).forEach(walk);
  })(data);
  return best;
}

// "457K watching" -> 457000. Takes the "N watching" text out of the lockup's metadata JSON.
function viewerCount(json) {
  const m = json.match(/"([\d.,]+)\s*([KkMm]?)\s*watching"/);
  if (!m) return 0;
  return parseFloat(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1);
}
