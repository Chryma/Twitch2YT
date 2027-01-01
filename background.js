// A URL string: resolves that YouTube or Kick channel to an embed URL for its current live stream (null if offline).
// { find: text }: searches both sites for streams live right now (see findLives).
chrome.runtime.onMessage.addListener((url, _, reply) => {
  if (url.find) return findLives(url.find).then(reply, () => reply(null)), true;
  const kick = url.match(/kick\.com\/([\w-]+)/i)?.[1];
  // www: that's the host we have permission for.
  const base = url.replace(/^https?:\/\/(www\.)?/i, 'https://www.').replace(/\/+$/, '').replace(/\/(live|streams|featured|videos)$/, '');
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

// Live streams matching text, as [{ site, url, src, name, title, info, img }], best match first. null if both searches failed.
async function findLives(text) {
  const [yt, kick] = await Promise.all([ytLives(text), kickLives(text)].map(p => p.catch(() => null)));
  if (!yt && !kick) return null;
  return rank(text, [...yt || [], ...kick || []]);
}

// YouTube fills its results up with loosely related streams. Keep channels with that name, and streams with every word in
// their name or title; the latter are mostly fans once a channel with exactly that name is there, so then leave them out.
function rank(text, found) {
  const squash = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const want = squash(text), words = text.split(/\s+/).map(squash);
  const score = r => {
    const name = squash(r.name), all = name + ' ' + squash(r.title);
    return name === want ? 3 : name.includes(want) ? 2 : words.every(w => all.includes(w)) ? 1 : 0;
  };
  const least = found.some(r => score(r) === 3) ? 2 : 1;
  return found.filter(r => score(r) >= least).sort((a, b) => score(b) - score(a));
}

async function ytLives(text) {
  // sp: YouTube's own "Live" search filter.
  const html = await (await fetch('https://www.youtube.com/results?sp=EgJAAQ%3D%3D&search_query=' + encodeURIComponent(text))).text();
  const found = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.videoRenderer;
    if (v?.videoId && JSON.stringify(v.badges || '').includes('LIVE_NOW')) {
      const owner = JSON.stringify([v.ownerText, v.longBylineText]);
      const path = owner.match(/"canonicalBaseUrl":"(\/@[\w.-]+)"/)?.[1]; // not for handles with other letters in them: use the ID
      const id = owner.match(/"browseId":"(UC[\w-]+)"/)?.[1];
      if (path || id) found.push({
        site: 'yt',
        url: 'https://www.youtube.com' + (path || '/channel/' + id),
        src: `https://www.youtube.com/embed/${v.videoId}?autoplay=1`,
        name: v.ownerText?.runs?.[0]?.text || path || '',
        title: v.title?.runs?.map(r => r.text).join('') || '',
        info: v.shortViewCountText?.runs?.map(r => r.text).join('') || '',
        img: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
      });
    }
    Object.values(o).forEach(walk);
  })(JSON.parse(html.match(/ytInitialData = (\{.*?\});<\/script>/s)[1]));
  return found;
}

// Kick matches channel names only (no spaces in those), needs 3 letters, and gives no stream title.
async function kickLives(text) {
  const r = await fetch('https://kick.com/api/search?searched_word=' + encodeURIComponent(text.replace(/\s/g, '')));
  return ((await r.json()).channels || []).filter(c => c.isLive && /^[\w-]+$/.test(c.slug)).map(c => ({
    site: 'kick',
    url: 'https://kick.com/' + c.slug,
    src: `https://player.kick.com/${c.slug}?autoplay=true`,
    name: c.user?.username || c.slug,
    title: '',
    info: (c.followersCount || 0).toLocaleString() + ' followers',
    img: c.user?.profilePic || '',
  }));
}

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
